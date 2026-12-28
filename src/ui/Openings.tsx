import { Chess } from 'chess.js'
import { useEffect, useRef, useState } from 'preact/hooks'
import { branches, casesFor, improve, linesFor, uciOf } from '../lib/advice'
import { explain, playLine, sanIt, uciMove } from '../lib/comment'
import { Engine, type Candidate } from '../lib/engine'
import { guideFor } from '../lib/guides'
import { classify } from '../lib/judge'
import { loadOpenings, positionKey, type Openings as Names } from '../lib/openings'
import { countDay } from '../lib/puzzles'
import { costOf, DEPTH, FINE, inBook, mastery, repertoire, rivalMove, teach, type Exit, type Memory, type Opening } from '../lib/repertoire'
import { points } from '../lib/stats'
import { loadLibrary, loadMemory, loadMistakes, loadProgress, rememberSpot, saveProgress, type Profile } from '../lib/store'
import type { Mistake } from '../lib/training'
import { loadOlder } from '../lib/sync'
import { Board, MiniBoard } from './Board'
import { Icon } from './icons'

const START = new Chess().fen()
const NODES = 300_000
const matches = (n: number) => (n === 1 ? 'una partita' : `${n} partite`)
const side = (o: Opening) => (o.color === 'white' ? 'con il Bianco' : 'con il Nero')
const numbered = (e: Exit) => `${Math.floor(e.spot.path.length / 2) + 1}${e.spot.path.length % 2 ? '…' : '.'} ${sanIt(e.san)}`

interface Data { list: Opening[]; memory: Memory; book: Names; games: number; more: boolean; mistakes: Mistake[] }
function useRepertoire(profile: Profile) {
  const [data, setData] = useState<Data>()
  const user = profile.chesscom
  const read = async () => {
    const [lib, memory, book, mistakes] = await Promise.all([user ? loadLibrary(user) : undefined, loadMemory(), loadOpenings(), loadMistakes()])
    setData({ list: repertoire(lib?.games ?? [], book), memory, book, mistakes, games: lib?.games.length ?? 0, more: !!lib?.pending.length })
  }
  useEffect(() => { read() }, [])
  return { data, read }
}

export function OpeningList({ profile }: { profile: Profile }) {
  const { data, read } = useRepertoire(profile)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const older = async () => {
    setBusy(true)
    setError(false)
    try {
      await loadOlder(profile.chesscom!, data!.games + 100, () => true)
      await read()
    } catch { setError(true) }
    setBusy(false)
  }
  if (!data) return <p class="quiet" role="status">Guardo come apri le tue partite…</p>
  const { list } = data
  return (
    <>
      <header class="page-head">
        <a class="back" href="#/tattiche"><Icon name="back" />Tattiche</a>
        <h1>Le tue aperture</h1>
      </header>
      {!list.length ? <p>{profile.chesscom ? 'Quando avrai finito qualche partita, qui troverai le aperture che giochi.' : <>Collega chess.com dal <a href="#/profilo">Profilo</a>: ricavo le aperture dalle tue partite.</>}</p> : (
        <>
          <p>Le riconosco dalle posizioni delle tue partite. Apri la tua per vedere varianti, situazioni possibili e consigli. Nel ripasso l'avversario risponde come hanno fatto i tuoi avversari, e quando una tua mossa abituale non va ti propongo quella giusta.</p>
          <ul class="list">
            {list.slice(0, 20).map((o) => {
              const m = mastery(o, data.memory)
              return (
                <li key={o.id}><a class="story" href={`#/aperture/${encodeURIComponent(o.id)}`}>
                  <span><strong>{o.name}</strong><br /><span class="state">{side(o)}, {matches(o.t.n)}, {Math.round(points(o.t))} punti su 100</span></span>
                  <span class="state">{m.total > 0 && `${m.known} su ${m.total} sicure`}</span>
                </a></li>
              )
            })}
          </ul>
          <p class="quiet">Le posizioni sicure sono quelle, tra le più frequenti nelle tue partite, in cui hai risposto bene al ripasso. Ho guardato {matches(data.games)}.</p>
          {error && <p class="error" role="alert">Non riesco a scaricare altre partite. Controlla la connessione e riprova.</p>}
          {data.more && <button class="secondary" disabled={busy} onClick={older}>{busy ? 'Scarico…' : 'Aggiungi partite più vecchie'}</button>}
        </>
      )}
    </>
  )
}

/** `line`: mosse da seguire esattamente, per provare una variante; `note`: spiegazione da mostrare alla mossa giusta. */
interface Run { n: number; path: string[]; line?: string[]; note?: string; title?: string }

export function OpeningPage({ id, profile }: { id: string; profile: Profile }) {
  const { data } = useRepertoire(profile)
  const [run, setRun] = useState<Run>()
  if (!data) return null
  const o = data.list.find((x) => x.id === id)
  if (!o) return <><h1>Apertura non trovata</h1><p>Non compare più tra le tue partite. <a href="#/aperture">Vedi le tue aperture</a>.</p></>
  const start = (path: string[], more: Omit<Run, 'n' | 'path'> = {}) => { setRun({ ...more, n: (run?.n ?? 0) + 1, path }); scrollTo(0, 0) }
  const guide = guideFor(o.id)
  const tips = improve(o, data.mistakes)
  const lines = guide ? linesFor(guide, o) : branches(o, data.book).map((item) => ({ item, path: uciOf(item.moves), times: 0 }))
  const cases = guide ? casesFor(guide, o) : []
  const text = (path: string[]) => playLine(START, path).map((m, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + sanIt(m.san)).join(' ')
  const exits = o.exits.slice(0, 3)
  return (
    <div class="review">
      <header class="page-head">
        <a class="back" href="#/aperture"><Icon name="back" />Le tue aperture</a>
        <h1>{o.name}</h1>
        <p class="quiet">{side(o).replace('c', 'C')}, {matches(o.t.n)}, {Math.round(points(o.t))} punti su 100</p>
      </header>
      {run ? <Drill key={run.n} o={o} data={data} run={run} start={profile.startRating} again={() => start(run.path, run)} close={() => { setRun(undefined); scrollTo(0, 0) }} /> : (
        <>
          {guide && <p>{guide.idea}</p>}
          <button class="primary" onClick={() => start([])}>Ripassa dalla prima mossa</button>
          {o.variants.length > 0 && (
            <section class="exits">
              <h2>Varianti riconosciute nelle tue partite</h2>
              <ul class="plain">{o.variants.map((v) => <li key={v.name}><strong>{v.name[0].toUpperCase() + v.name.slice(1)}</strong> <span class="state">{matches(v.t.n)}, {Math.round(points(v.t))} punti su 100</span></li>)}</ul>
            </section>
          )}
          <section class="advice">
            <h2>Come migliorarla</h2>
            <ul>
              {tips.map((t) => <li key={t.text}>{t.text} {t.mistake && <a href={`#/rigioca/${t.mistake}`}>Rigioca da qui</a>}</li>)}
              {guide?.plans.map((p) => <li key={p}>{p}</li>)}
              {!tips.length && !guide && <li>Nelle tue partite non vedo ancora errori ripetuti in questa apertura. Ripassala e giocala ancora: i consigli arrivano con le prossime partite.</li>}
            </ul>
          </section>
          {lines.length > 0 && (
            <section class="exits">
              <h2>Varianti da provare</h2>
              <ul>
                {lines.map(({ item, path, times }) => (
                  <li key={item.moves} class="exit">
                    <MiniBoard fen={playLine(START, path).at(-1)!.after} orientation={o.color} last={path.at(-1)} />
                    <div>
                      <strong>{item.name[0].toUpperCase() + item.name.slice(1)}</strong>
                      <p>{item.why} <span class="state">{times ? `L’hai già incontrata in ${matches(times)}.` : 'Nuova per te.'}</span></p>
                      <p class="variation-text">{text(path)}</p>
                      <button class="secondary" onClick={() => start([], { line: path, title: item.name })}>Prova la variante</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {cases.length > 0 && (
            <section class="exits">
              <h2>Situazioni che possono capitare</h2>
              <ul>
                {cases.map(({ item, path, times }) => (
                  <li key={item.moves} class="exit">
                    <MiniBoard fen={playLine(START, path).at(-1)!.after} orientation={o.color} last={path.at(-1)} />
                    <div>
                      <strong>L'avversario gioca {sanIt(item.moves.split(' ').at(-1)!)}</strong>
                      <p>{item.what} <span class="state">{times > 0 && `Ti è già capitato in ${matches(times)}.`}</span></p>
                      <button class="secondary" onClick={() => start(path, { line: uciOf(`${item.moves} ${item.answer}`), note: item.why })}>Trova la risposta</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {exits.length > 0 && (
            <section class="exits">
              <h2>Dove esci dalla teoria</h2>
              <ul>
                {exits.map((e) => (
                  <li key={positionKey(e.spot.fen) + e.uci} class="exit">
                    <MiniBoard fen={e.spot.fen} orientation={o.color} last={e.spot.path.at(-1)} />
                    <div>
                      <strong>{numbered(e)}</strong>
                      <p>{e.t.n === 1 ? 'L’hai giocata una volta' : `L’hai giocata ${e.t.n} volte`}, {Math.round(points(e.t))} punti su 100. Non è tra le mosse conosciute: vediamo se regge.</p>
                      <button class="secondary" onClick={() => start(e.spot.path)}>Parti da qui</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}

type Status = 'rival' | 'play' | 'check' | 'told' | 'end' | 'broken'
interface Told { good: boolean; title: string; text: string; correct?: string }

/** Una variante dall'inizio alla fine: l'avversario segue le partite dell'utente, poi la teoria. */
function Drill({ o, data, run: { path, line, note, title: name }, start, again, close }: { o: Opening; data: Data; run: Run; start: number; again: () => void; close: () => void }) {
  const chess = useRef<Chess | null>(null)
  if (!chess.current) {
    chess.current = new Chess()
    path.forEach((u) => chess.current!.move(uciMove(u)))
  }
  const c = chess.current
  const engine = useRef<Engine | null>(null)
  const list = useRef<Promise<Candidate[]> | null>(null)
  const alive = useRef(true)
  const memory = useRef(data.memory)
  const extra = useRef(0)
  const [status, setStatus] = useState<Status>('rival')
  const [told, setTold] = useState<Told>()
  const [marks, setMarks] = useState<boolean[]>([])
  const [trial, setTrial] = useState<{ fen: string; uci: string }>()
  const myTurn = () => (c.turn() === 'w') === (o.color === 'white')
  const push = (u: string) => c.move(uciMove(u))
  const broken = () => { if (alive.current) setStatus('broken') }
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

  const ask = () => {
    // Si cerca mentre l'utente pensa: così la risposta è pronta.
    list.current = engine.current!.candidates(c.fen(), 6, NODES)
    list.current.catch(broken)
    setStatus('play')
  }
  const end = async (all: boolean[]) => {
    setStatus('end')
    if (all.some(Boolean)) saveProgress(countDay(await loadProgress(start)))
  }
  const go = async (all: boolean[]) => {
    setTold(undefined)
    setTrial(undefined)
    if (line && c.history().length >= line.length) return end(all)
    if (c.isGameOver() || (c.history().length >= DEPTH && all.length)) return end(all)
    if (myTurn()) return ask()
    setStatus('rival')
    try {
      let uci = line ? line[c.history().length] : rivalMove(o, c.fen(), memory.current)
      if (!uci) {
        // Finite le proprie partite si continua ancora un po', con la teoria finché c'è.
        if (extra.current++ >= 3) return end(all)
        const found = await engine.current!.candidates(c.fen(), 6, 100_000)
        const good = found.filter((x) => costOf(found, x, o.color === 'white' ? 'black' : 'white') <= FINE)
        uci = (good.find((x) => inBook(data.book, c.fen(), x.uci)) ?? good[0]).uci
      }
      await wait(450)
      if (!alive.current) return
      push(uci)
      go(all)
    } catch { broken() }
  }
  useEffect(() => {
    engine.current = new Engine()
    go([])
    return () => { alive.current = false; engine.current?.dispose() }
  }, [])

  const move = async (uci: string) => {
    const fen = c.fen()
    const done = playLine(fen, [uci])[0]
    setTrial({ fen: done.after, uci })
    setStatus('check')
    try {
      let all = await list.current!
      const habits = o.spots.get(positionKey(fen))?.moves ?? []
      // Le mosse fuori dalle prime sei si valutano a parte.
      for (const u of new Set([uci, ...(line ? [line[c.history().length]] : []), ...[...habits].sort((a, b) => b.t.n - a.t.n).slice(0, 1).map((h) => h.uci)])) {
        if (all.some((x) => x.uci === u)) continue
        const after = playLine(fen, [u])[0].after
        if (new Chess(after).isGameOver()) continue
        all = [...all, { uci: u, score: (await engine.current!.evaluate(after, NODES)).score }]
      }
      const target = line ? line[c.history().length] : teach(all, fen, habits, data.book)
      const mine = all.find((x) => x.uci === uci)
      const cost = mine ? costOf(all, mine, o.color) : 0
      const right = uci === target || cost <= FINE
      const why = right ? undefined : (await engine.current!.evaluate(done.after, NODES)).pv
      if (!alive.current) return
      const book = inBook(data.book, fen, uci)
      const say = explain({
        move: done, verdict: right ? 'best' : classify(cost), before: all[0].score, after: mine?.score ?? all[0].score,
        bestLine: right ? [uci] : [target], replyLine: why ?? [],
      }).text.replace(/^La scelta più precisa/, uci === target ? '$&' : 'Una buona scelta')
      const wanted = sanIt(playLine(fen, [target])[0].san)
      memory.current = await rememberSpot(memory.current, fen, right)
      if (!alive.current) return
      const next = [...marks, right]
      setMarks(next)
      if (uci === target) {
        setTold({ good: true, title: book ? 'Giusta' : 'Giusta, anche se non è di teoria', text: note ?? say, correct: note && target })
        // La spiegazione di una situazione resta finché l'utente non va avanti.
        if (note) return setStatus('told')
        push(uci)
        await wait(2000)
        if (alive.current) go(next)
      } else {
        const usual = habits.some((h) => h.uci === target)
        setTold({
          good: right, correct: target, title: right ? 'Va bene anche questa' : `Meglio ${wanted}`,
          text: right ? `${say} ${usual && !line ? `Tu di solito giochi ${wanted}: continuiamo da lì.` : `Il ripasso prosegue con ${wanted}.`}` : note ? `${say} ${note}` : say,
        })
        setStatus('told')
      }
    } catch { broken() }
  }
  const accept = () => {
    push(told!.correct!)
    go(marks)
  }

  const showing = status === 'told' || (status === 'check' && trial)
  const right = marks.filter(Boolean).length
  const last = showing && trial ? trial.uci : c.history({ verbose: true }).at(-1)?.lan
  const title = told?.title ?? (status === 'end' ? (marks.length ? `${right} su ${marks.length} al primo colpo` : 'Variante finita') : status === 'broken' ? 'Il computer si è fermato'
    : status === 'check' ? 'Controllo la mossa…' : status === 'rival' ? 'Muove l’avversario' : 'Che cosa giochi?')
  return (
    <div class="desk">
      <div class="table">
        <Board fen={showing && trial ? trial.fen : c.fen()} orientation={o.color} last={last} label={title}
          tint={told ? (told.good ? 'right' : 'wrong') : undefined}
          arrows={status === 'told' && told?.correct ? [{ uci: told.correct, brush: 'green' }] : []} onMove={status === 'play' ? move : undefined} />
      </div>
      <div class="notes">
        <section class={`comment ${told ? (told.good ? 'v-best' : 'v-mistake') : ''}`} aria-live="polite">
          <h2>{title}</h2>
          <p>{told?.text ?? (status === 'end' ? (line && right === marks.length ? 'La conosci. Provala nella prossima partita.' : right === marks.length ? 'Questa variante la conosci. Al prossimo giro l’avversario può cambiare strada.' : 'Le posizioni sbagliate torneranno più spesso nei prossimi ripassi.')
            : status === 'broken' ? 'Ricarica la pagina e riprova.' : name ? `Variante: ${name[0].toLowerCase()}${name.slice(1)}.` : 'Gioca la mossa che faresti in partita.')}</p>
        </section>
        <div class="actions">
          {status === 'told' ? <button class="primary" onClick={accept}>Continua</button>
            : status === 'end' ? <button class="primary" onClick={again}>{line ? 'Ripeti' : 'Un’altra variante'}</button> : null}
          <button class="secondary" onClick={close}>{status === 'end' ? 'Torna all’apertura' : 'Smetti'}</button>
        </div>
        {c.history().length > 0 && <p class="variation-text">{playLine(START, c.history({ verbose: true }).map((h) => h.lan)).map((h) => sanIt(h.san)).join(' ')}</p>}
      </div>
    </div>
  )
}
