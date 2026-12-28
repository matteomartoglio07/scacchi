import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { analyseGame, type Analysis, type Ply } from '../lib/analyse'
import { fetchAccuracy, type Color, type Game } from '../lib/chesscom'
import { playLine, sanIt } from '../lib/comment'
import { Engine, EnginePool } from '../lib/engine'
import { formatScore, isError, isKey, isSerious, winPercent, type Score, type Verdict } from '../lib/judge'
import { seconds, thinkTimes } from '../lib/clock'
import { commentOn, gradeOf, overview, phaseAccuracy, PHASES } from '../lib/review'
import type { NewsGame } from '../lib/news'
import { loadOpenings } from '../lib/openings'
import { gameRatings } from '../lib/performance'
import { goodEnough } from '../lib/retry'
import { isLive, loadAnalysis, loadLibrary, loadLive, loadNews, mistakesOf, recordReview, saveAnalysis, type LiveGame } from '../lib/store'
import { Board, type Arrow } from './Board'
import { refreshNews } from './Book'
import { Icon } from './icons'
import { diagnose, groupInfo, groupOf } from '../lib/training'
import { Badge, VERDICTS } from './verdicts'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const other = (c: Color): Color => (c === 'white' ? 'black' : 'white')
const percent = (n: number | null) => (n === null ? 'n.d.' : n.toFixed(1).replace('.', ','))
const moveNumber = (p: Ply) => `${p.fenBefore.split(' ')[5]}${p.color === 'white' ? '.' : '…'}`

type Side = { name: string; rating: number }
interface Subject {
  id: string
  pgn: string
  white: Side
  black: Side
  orientation: Color
  /** Colore dell'utente; assente per le partite altrui. */
  mine?: Color
  /** Fine della partita, in secondi. */
  endTime: number
  title: string
  subtitle: string
  url?: string
  source: string
  /** Precisione ufficiale di chess.com, se la partita è stata revisionata lì. */
  accuracy?: Record<Color, number>
  /** Serve alla stima dell'Elo: c'è solo per le partite di chess.com. */
  rated?: { winner: Color | null; timeClass: string }
  /** Chi ha vinto; null se è patta. Assente se non si sa. */
  winner?: Color | null
  back: [string, string]
}

const winnerOf = (g: Game): Color | null => (g.outcome === 'draw' ? null : g.outcome === 'win' ? g.userColor : other(g.userColor))
const RESULT = { win: 'Hai vinto', loss: 'Hai perso', draw: 'Patta' }

export function GameReview({ id, user }: { id: string; user: string }) {
  const [game, setGame] = useState<Game | null | undefined>()
  const [live, setLive] = useState<Subject | null>(null)
  useEffect(() => {
    if (isLive(id)) { loadLive().then((all) => { const g = all.find((x) => x.id === id); g ? setLive(liveSubject(g)) : setGame(null) }); return }
    let alive = true
    loadLibrary(user).then((l) => {
      const found = l?.games.find((g) => g.id === id)
      setGame(found ?? null)
      if (found && !found.accuracy) fetchAccuracy(found, user).then((accuracy) => alive && accuracy && setGame({ ...found, accuracy })).catch(() => {})
    })
    return () => { alive = false }
  }, [])
  if (live) return <Review subject={live} />
  if (game === undefined) return null
  if (!game) return <Missing back="#/partite" text="Aprila dall'elenco delle tue partite." />
  return <Review subject={{
    ...game, orientation: game.userColor, mine: game.userColor,
    title: `${RESULT[game.outcome]} contro ${game[other(game.userColor)].name}`, subtitle: game.opening,
    winner: winnerOf(game), rated: { timeClass: game.timeClass, winner: winnerOf(game) },
    source: 'chess.com', back: ['#/partite', 'Le tue partite'],
  }} />
}

function liveSubject(g: LiveGame): Subject {
  const chess = new Chess()
  g.moves.forEach((m) => chess.move(m))
  const name = (c: Color) => (!g.mine ? (c === 'white' ? 'Bianco' : 'Nero') : c === g.mine ? 'Tu' : g.rival || 'Avversario')
  const won = g.result === '1-0' ? 'white' : g.result === '0-1' ? 'black' : null
  const outcome = g.result === '*' ? 'Partita interrotta' : !won ? 'Patta' : !g.mine ? `Vince il ${won === 'white' ? 'Bianco' : 'Nero'}` : won === g.mine ? 'Hai vinto' : 'Hai perso'
  return {
    id: g.id, winner: g.result === '*' ? undefined : won, endTime: g.date / 1000, pgn: chess.pgn(), white: { name: name('white'), rating: 0 }, black: { name: name('black'), rating: 0 },
    orientation: g.mine ?? 'white', mine: g.mine, title: g.rival ? `${outcome} contro ${g.rival}` : outcome,
    subtitle: 'Partita dal vivo', source: '', back: ['#/dalvivo', 'Dal vivo'],
  }
}

export function NewsReview({ id }: { id: string }) {
  const [game, setGame] = useState<NewsGame | null | undefined>()
  useEffect(() => {
    (async () => {
      const saved = (await loadNews())?.games.find((g) => g.id === id)
      setGame(saved ?? (await refreshNews().catch(() => [])).find((g) => g.id === id) ?? null)
    })()
  }, [])
  if (game === undefined) return null
  if (!game) return <Missing back="#/libro/tornei" text="Potrebbe essere uscita dall'archivio delle partite recenti." />
  return <Review subject={{
    ...game, endTime: 0, orientation: game.winner ?? 'white', subtitle: `${game.event}, ${game.round.toLowerCase()}${game.place ? `, ${game.place}` : ''}`,
    source: 'Lichess', back: ['#/libro/tornei', 'Dai tornei'],
  }} />
}

const Missing = ({ back, text }: { back: string; text: string }) => (
  <><h1>Partita non trovata</h1><p>{text}</p><a class="secondary" href={back}>Torna all'elenco</a></>
)

function Review({ subject }: { subject: Subject }) {
  const [analysis, setAnalysis] = useState<Analysis>()
  const [progress, setProgress] = useState({ done: 0, total: 1, fen: START })
  const [error, setError] = useState('')
  const [run, setRun] = useState(0)

  useEffect(() => {
    let engine: EnginePool | undefined
    let alive = true
    const finish = (a: Analysis) => {
      setAnalysis(a)
      if (subject.mine) recordReview(subject.id, subject.endTime, mistakesOf(subject, a, subject.mine))
    }
    ;(async () => {
      const saved = await loadAnalysis(subject.id)
      if (!alive) return
      if (saved) return finish(saved)
      try {
        const openings = await loadOpenings()
        if (!alive) return
        engine = new EnginePool()
        const result = await analyseGame(subject.pgn, engine, (done, total, fen) => alive && setProgress({ done, total, fen }), openings)
        if (!alive) return
        await saveAnalysis(subject.id, result)
        finish(result)
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : 'Analisi non riuscita.')
      } finally {
        engine?.dispose()
      }
    })()
    return () => {
      alive = false
      engine?.dispose()
    }
  }, [run])

  return (
    <div class="review">
      <header class="page-head">
        <a class="back" href={subject.back[0]}><Icon name="back" />{subject.back[1]}</a>
        <h1>{subject.title}</h1>
        <p class="quiet">{(subject.mine && analysis?.opening) || subject.subtitle} {subject.url && <a href={subject.url} target="_blank" rel="noreferrer">Vedi su {subject.source}</a>}</p>
      </header>
      {analysis ? <Annotated subject={subject} analysis={analysis} /> : (
        <div class="desk">
          <div class="table">
            <Player side={subject[other(subject.orientation)]} color={other(subject.orientation)} />
            <Board fen={progress.fen} orientation={subject.orientation} label="Posizione in analisi" />
            <Player side={subject[subject.orientation]} color={subject.orientation} />
          </div>
          <div class="notes">
            {error ? (
              <p class="error" role="alert">{error} <button class="link" onClick={() => { setError(''); setRun(run + 1) }}>Riprova</button></p>
            ) : (
              <div class="stack">
                <label for="progress">Analizzo la partita: {Math.round((progress.done / progress.total) * 100)}%</label>
                <progress id="progress" value={progress.done} max={progress.total} />
                <p class="quiet">Può servire circa un minuto. Tieni aperta la pagina: la prossima volta sarà già pronta.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Player({ side, color }: { side: Side; color: Color }) {
  return (
    <p class="player">
      <span class={`side ${color}`} role="img" aria-label={color === 'white' ? 'Bianco' : 'Nero'} />
      <strong>{side.name}</strong> {side.rating > 0 && <small>{side.rating}</small>}
    </p>
  )
}

interface Line { kind: 'why' | 'best'; frames: string[]; ucis: string[]; sans: string[]; step: number; auto: boolean }
interface Retry { fen: string; uci?: string; state: 'try' | 'check' | 'wrong' | 'right' | 'also'; count: number }

function Annotated({ subject, analysis }: { subject: Subject; analysis: Analysis }) {
  const { plies } = analysis
  const { mine, orientation } = subject
  const [at, setAt] = useState(0) // 0 = posizione iniziale, n = dopo la n-esima semimossa
  const [line, setLine] = useState<Line | null>(null)
  const [retry, setRetry] = useState<Retry | null>(null)
  const [tab, setTab] = useState<'summary' | 'moves'>('summary')
  const engine = useRef<Engine | null>(null)
  const table = useRef<HTMLDivElement>(null)
  const ply = at > 0 ? plies[at - 1] : undefined
  const said = useMemo(() => (at > 0 ? commentOn(analysis, at - 1) : undefined), [analysis, at])
  const times = useMemo(() => { const t = thinkTimes(subject.pgn); return t.length === plies.length ? t : [] }, [subject, plies])
  const story = useMemo(() => overview(analysis, { mine, winner: subject.winner, times }), [analysis, times])

  useEffect(() => () => engine.current?.dispose(), [])

  const go = (n: number) => {
    setAt(Math.max(0, Math.min(plies.length, n)))
    setLine(null)
    setRetry(null)
  }
  const step = (d: number) => {
    if (line) setLine({ ...line, auto: false, step: Math.max(0, Math.min(line.frames.length - 1, line.step + d)) })
    else go(at + d)
  }
  const keys = useRef({ step, go })
  keys.current = { step, go }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'ArrowLeft') keys.current.step(-1)
      else if (e.key === 'ArrowRight') keys.current.step(1)
      else return
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!line?.auto || line.step >= line.frames.length - 1) return
    const t = setTimeout(() => setLine({ ...line, step: line.step + 1 }), 1000)
    return () => clearTimeout(t)
  }, [line])

  const showLine = (kind: Line['kind']) => {
    if (!ply) return
    const moves = playLine(ply.fenBefore, kind === 'best' ? ply.bestLine : [ply.uci, ...ply.replyLine])
    setRetry(null)
    setLine({ kind, step: 0, auto: true, frames: [ply.fenBefore, ...moves.map((m) => m.after)], ucis: moves.map((m) => m.lan), sans: moves.map((m) => sanIt(m.san)) })
  }

  const attempt = async (uci: string) => {
    if (!ply || !retry) return
    const done = playLine(ply.fenBefore, [uci])[0]
    if (!done) return
    const base = { fen: done.after, uci, count: retry.count + 1 }
    if (uci === ply.bestLine[0]) return setRetry({ ...base, state: 'right' })
    if (uci === ply.uci) return setRetry({ ...base, state: 'wrong' })
    setRetry({ ...base, state: 'check' })
    try {
      engine.current ??= new Engine()
      const before = at > 1 ? plies[at - 2].score : analysis.startScore
      const next: Retry = { ...base, state: (await goodEnough(engine.current, ply.fenBefore, uci, before)) ? 'also' : 'wrong' }
      setRetry((r) => (r?.state === 'check' && r.uci === uci ? next : r))
    } catch {
      setRetry((r) => (r?.state === 'check' ? { ...base, state: 'wrong' } : r))
    }
  }

  // Sul telefono la scacchiera sale in cima, così il commento resta visibile sotto.
  const showBoard = () => { if (innerWidth < 704) table.current?.scrollIntoView({ block: 'start' }) }
  const nextKey = useMemo(() => plies.findIndex((p, i) => i >= at && isKey(p.verdict)) + 1, [at, plies])
  const total = plies.filter((p) => isKey(p.verdict)).length
  const correctable = !!ply && isError(ply.verdict) && !!ply.bestLine[0]
  const score = ply?.score ?? analysis.startScore
  // Dopo un proprio errore si può passare subito agli esercizi sullo stesso tema.
  const weak = correctable && ply && ply.color === mine && isSerious(ply.verdict)
    ? groupOf(diagnose(ply, at > 1 ? plies[at - 2].score : analysis.startScore)) : ''
  const over = at === plies.length && !!ply?.san.endsWith('#')

  let fen = ply?.fen ?? analysis.startFen
  let last = ply?.uci
  let verdict: Verdict | undefined = ply?.verdict
  let tint: 'right' | 'wrong' | undefined
  // Verde: che cosa si poteva giocare. Rossa: come l'avversario punisce l'errore.
  let arrows: Arrow[] = correctable && ply && isSerious(ply.verdict)
    ? [{ uci: ply.bestLine[0], brush: 'green' }, ...(said?.show && ply.replyLine[0] ? [{ uci: ply.replyLine[0], brush: 'red' } as Arrow] : [])] : []
  if (line) {
    fen = line.frames[line.step]
    last = line.step ? line.ucis[line.step - 1] : undefined
    verdict = line.step === 1 ? (line.kind === 'best' ? 'best' : ply?.verdict) : undefined
    arrows = []
  } else if (retry) {
    fen = retry.fen
    last = retry.uci
    verdict = retry.state === 'right' ? 'best' : retry.state === 'also' ? 'excellent' : undefined
    tint = retry.state === 'wrong' ? 'wrong' : undefined
    arrows = []
  }
  const solved = retry?.state === 'right' || retry?.state === 'also'

  return (
    <div class="desk">
      <div class="table" ref={table}>
        <Player side={subject[other(orientation)]} color={other(orientation)} />
        <div class="with-gauge">
          <Gauge score={score} bottom={orientation} over={over} />
          <Board fen={fen} orientation={orientation} last={last} verdict={verdict} tint={tint} arrows={arrows} reset={retry?.count}
            onMove={retry?.state === 'try' ? attempt : undefined}
            label={retry ? 'Trova una mossa migliore' : ply ? `Posizione dopo ${moveNumber(ply)} ${ply.san}` : 'Posizione iniziale'} />
        </div>
        <Player side={subject[orientation]} color={orientation} />
        <nav class="steps" aria-label="Scorri la partita">
          <button onClick={() => go(0)} disabled={at === 0} aria-label="Inizio"><Icon name="first" /></button>
          <button onClick={() => step(-1)} disabled={line ? line.step === 0 : at === 0} aria-label="Mossa precedente"><Icon name="prev" /></button>
          <button onClick={() => step(1)} disabled={line ? line.step === line.frames.length - 1 : at === plies.length} aria-label="Mossa successiva"><Icon name="next" /></button>
          <button onClick={() => go(plies.length)} disabled={at === plies.length} aria-label="Fine"><Icon name="last" /></button>
        </nav>
      </div>

      <div class="notes">
        <section class={`comment ${verdict ? `v-${verdict}` : tint ? 'v-blunder' : ''}`} aria-live="polite">
          {!ply ? (
            <>
              <h2>{total === 0 ? 'Nessun momento critico' : total === 1 ? 'Un momento chiave' : `${total} momenti chiave`}</h2>
              <p>{total === 0 ? 'Una partita equilibrata: scorrila mossa per mossa.' : 'Ti porto dove la partita è cambiata: errori, mosse mancate e mosse forti.'}</p>
              {story.lines.length > 0 && <p>{story.lines.join(' ')}</p>}
              {story.turn && <p>La mossa che ha deciso la partita è <button class="link" onClick={() => { setTab('moves'); go(story.turn!); showBoard() }}>{moveNumber(plies[story.turn - 1])} {plies[story.turn - 1].san}</button>.</p>}
            </>
          ) : retry ? (
            <>
              <h2>{solved ? (retry.state === 'right' ? 'Esatto, è la mossa migliore' : 'Va bene anche questa') : retry.state === 'wrong' ? 'Non basta' : retry.state === 'check' ? 'Controllo la mossa…' : 'Trova una mossa migliore'}</h2>
              <p>{solved ? (said?.lesson || 'Hai corretto il punto critico.') : retry.state === 'wrong' ? 'Questa mossa non risolve il problema. Guarda che cosa minaccia l’avversario.' : `Tocca un pezzo e poi la casa. In partita è stata giocata ${ply.san}.`}</p>
            </>
          ) : line ? (
            <>
              <h2>{line.kind === 'best' ? 'Come si doveva giocare' : 'Che cosa succede dopo'}</h2>
              <p class="variation">{line.sans.map((s, i) => (
                <button key={i} aria-current={line.step === i + 1 ? 'step' : undefined} onClick={() => setLine({ ...line, auto: false, step: i + 1 })}>{s}</button>
              ))}</p>
            </>
          ) : (
            <>
              <h2><Badge v={ply.verdict} /><span>{moveNumber(ply)} {ply.san} <em>è {VERDICTS[ply.verdict].label}</em></span></h2>
              <p>{said?.text}</p>
              {said?.lesson && ply.color === (mine ?? ply.color) && <p class="lesson"><strong>Da ricordare:</strong> {said.lesson}</p>}
              {times[at - 1] !== undefined && <p class="quiet">Tempo per la mossa: {seconds(times[at - 1])}</p>}
            </>
          )}
        </section>

        <div class="actions">
          {line ? (
            <button class="primary" onClick={() => setLine(null)}>Torna alla partita</button>
          ) : retry ? (
            <>
              {retry.state === 'wrong' && ply && <button class="primary" onClick={() => setRetry({ fen: ply.fenBefore, state: 'try', count: retry.count + 1 })}>Riprova</button>}
              {retry.state !== 'right' && <button class="secondary" onClick={() => showLine('best')}>{solved ? 'Mossa migliore' : 'Mostra la soluzione'}</button>}
              <button class={solved ? 'primary' : 'link'} onClick={() => setRetry(null)}>Torna alla partita</button>
            </>
          ) : (
            <>
              {total > 0 && (
                <button class="primary" disabled={!nextKey} onClick={() => { setTab('moves'); go(nextKey); showBoard() }}>
                  {at === 0 ? 'Inizia la revisione' : nextKey ? 'Prossimo momento chiave' : 'Momenti chiave finiti'}
                </button>
              )}
              {correctable && ply && (
                <>
                  <button class="secondary" onClick={() => setRetry({ fen: ply.fenBefore, state: 'try', count: 0 })}>Riprova tu</button>
                  <button class="secondary" onClick={() => showLine('why')}>{said?.show ?? 'Perché?'}</button>
                  <button class="secondary" onClick={() => showLine('best')}>Mossa migliore</button>
                  {weak && subject.id && <a class="secondary" href={`#/rigioca/${subject.id}-${at - 1}`}>Rigioca da qui</a>}
                  {weak && weak !== 'posizione' && <a class="secondary" href={`#/tattiche/debole-${weak}`}>Allena: {groupInfo(weak).name.toLowerCase()}</a>}
                </>
              )}
            </>
          )}
        </div>

        <Graph analysis={analysis} at={at} go={go} />
        <div class="filters" role="group" aria-label="Dettagli">
          <button aria-pressed={tab === 'summary'} onClick={() => setTab('summary')}>Riepilogo</button>
          <button aria-pressed={tab === 'moves'} onClick={() => setTab('moves')}>Mosse</button>
        </div>
        {tab === 'summary' ? <Summary subject={subject} analysis={analysis} /> : <Sheet plies={plies} at={at} go={go} />}
      </div>
    </div>
  )
}

function Gauge({ score, bottom, over }: { score: Score; bottom: Color; over: boolean }) {
  const text = over ? 'Matto' : formatScore(score)
  return (
    <div class={`gauge ${bottom}`} role="img" aria-label={`Valutazione ${text}`}>
      <span style={{ height: `${winPercent(score, 'white')}%` }} />
      <b>{over ? '#' : text}</b>
    </div>
  )
}

function Graph({ analysis, at, go }: { analysis: Analysis; at: number; go: (n: number) => void }) {
  const { plies } = analysis
  const n = plies.length
  const values = [analysis.startScore, ...plies.map((p) => p.score)].map((s) => winPercent(s, 'white'))
  const x = (i: number) => (i / n) * 300
  const points = values.map((v, i) => `${x(i)},${80 - v * 0.8}`)
  const pick = (e: MouseEvent) => {
    const box = (e.currentTarget as Element).getBoundingClientRect()
    go(Math.round(((e.clientX - box.left) / box.width) * n))
  }
  return (
    <figure class="graph">
      <svg viewBox="0 0 300 80" preserveAspectRatio="none" onClick={pick} role="img" aria-label="Andamento del vantaggio: più chiaro significa meglio per il Bianco">
        <polygon points={`0,80 ${points.join(' ')} 300,80`} />
        <line class="mid" x1="0" x2="300" y1="40" y2="40" />
        <line class="now" x1={x(at)} x2={x(at)} y1="0" y2="80" />
      </svg>
      {plies.map((p, i) => isKey(p.verdict) && (
        <span key={i} class={`dot v-${p.verdict}`} style={{ left: `${((i + 1) / n) * 100}%`, top: `${100 - values[i + 1]}%` }} />
      ))}
    </figure>
  )
}

function Sheet({ plies, at, go }: { plies: Ply[]; at: number; go: (n: number) => void }) {
  const current = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLOListElement>(null)
  useEffect(() => {
    if (current.current && box.current) box.current.scrollTop = current.current.offsetTop - box.current.clientHeight / 2
  }, [at])

  const rows: { n: string; cells: [number?, number?] }[] = []
  plies.forEach((p, i) => {
    if (p.color === 'white' || rows.length === 0) rows.push({ n: p.fenBefore.split(' ')[5], cells: [] })
    rows[rows.length - 1].cells[p.color === 'white' ? 0 : 1] = i
  })
  const cell = (i?: number) => {
    if (i === undefined) return <span />
    const p = plies[i]
    const marked = isKey(p.verdict) || p.verdict === 'inaccuracy'
    return (
      <button ref={at === i + 1 ? current : undefined} class={marked ? `marked v-${p.verdict}` : ''} aria-current={at === i + 1 ? 'step' : undefined}
        aria-label={`${p.san}, ${VERDICTS[p.verdict].label}`} onClick={() => go(i + 1)}>
        <span>{p.san}</span>{marked && <Badge v={p.verdict} />}
      </button>
    )
  }
  return (
    <ol class="sheet" ref={box} aria-label="Mosse">
      {rows.map((r) => <li key={r.n}><span class="num">{r.n}</span>{cell(r.cells[0])}{cell(r.cells[1])}</li>)}
    </ol>
  )
}

function Summary({ subject, analysis }: { subject: Subject; analysis: Analysis }) {
  const phases = useMemo(() => phaseAccuracy(analysis), [analysis])
  const grade = (n: number | null) => { if (n === null) return <td class="quiet">–</td>; const g = gradeOf(n); return <td class={`v-${g.v}`}>{g.label}</td> }
  const count = (v: Verdict, c: Color) => analysis.plies.filter((p) => p.verdict === v && p.color === c).length
  const official = subject.accuracy
  const accuracy = official ?? analysis.accuracy
  const moves = (c: Color) => analysis.plies.filter((p) => p.color === c).length
  const elo = subject.rated ? gameRatings({
    ...subject.rated, accuracy, ratings: { white: subject.white.rating, black: subject.black.rating }, moves: { white: moves('white'), black: moves('black') },
  }) : null
  const head = (c: Color) => <th scope="col"><span class={`side ${c}`} role="img" aria-label={c === 'white' ? 'Bianco' : 'Nero'} /> {c === subject.mine ? 'Tu' : subject[c].name}</th>
  return (
    <>
      <table class="summary">
        <thead><tr><td />{head('white')}<td />{head('black')}</tr></thead>
        <tbody>
          <tr class="accuracy">
            <th scope="row">Precisione</th>
            <td><span class={subject.mine === 'white' ? 'yours' : ''}>{percent(accuracy.white)}</span></td><td />
            <td><span class={subject.mine === 'black' ? 'yours' : ''}>{percent(accuracy.black)}</span></td>
          </tr>
          {elo && (
            <tr class="accuracy">
              <th scope="row">Elo stimato</th>
              <td><span class={subject.mine === 'white' ? 'yours' : ''}>{elo.white}</span></td><td />
              <td><span class={subject.mine === 'black' ? 'yours' : ''}>{elo.black}</span></td>
            </tr>
          )}
          {(Object.keys(VERDICTS) as Verdict[]).filter((v) => v !== 'forced').map((v) => (
            <tr key={v} class={`v-${v}`}><th scope="row">{VERDICTS[v].name}</th><td>{count(v, 'white')}</td><td><Badge v={v} /></td><td>{count(v, 'black')}</td></tr>
          ))}
          {phases.map((p) => <tr key={p.phase} class="phase"><th scope="row">{PHASES[p.phase]}</th>{grade(p.white)}<td />{grade(p.black)}</tr>)}
        </tbody>
      </table>
      <p class="quiet">{official
        ? 'La precisione è quella ufficiale di chess.com. I giudizi sulle singole mosse li calcola questa app: chess.com non li pubblica, quindi qualcuno può essere diverso.'
        : `La precisione è una stima, di solito a 3 o 4 punti da quella di chess.com.${subject.source === 'chess.com' ? ' Se revisioni la partita su chess.com, qui compare il valore ufficiale.' : ''}`}</p>
      {elo && <p class="quiet">L’Elo stimato dice a che livello è stata giocata questa singola partita. Conta la precisione rispetto a chi ha il vostro punteggio, più il risultato. chess.com non pubblica la sua formula, quindi il numero può differire dal suo anche di 200 punti o più.</p>}
    </>
  )
}
