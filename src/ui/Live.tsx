import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Analysis } from '../lib/analyse'
import { sanIt } from '../lib/comment'
import { commentOn } from '../lib/review'
import type { Color } from '../lib/chesscom'
import { formatScore } from '../lib/judge'
import { loadLive, loadOpenLive, saveAnalysis, saveLive, saveOpenLive, type LiveGame } from '../lib/store'
import { findWhite, flatten, homography, makeView, project, Tracker, validCorners, type Point, type Rotation, type Sight } from '../lib/vision'
import { Board } from './Board'
import { Icon } from './icons'
import { isHandheld, useCamera } from './useCamera'
import { useCoach } from './useCoach'
import { Badge, VERDICTS } from './verdicts'

const day = new Intl.DateTimeFormat('it', { day: 'numeric', month: 'long' })
const replay = (moves: string[]) => {
  const chess = new Chess()
  moves.forEach((m) => chess.move(m))
  return chess
}

export function Live() {
  const [game, setGame] = useState<LiveGame | null>(null)
  if (game) return <Session start={game} onLeave={() => setGame(null)} />
  return <Setup onStart={setGame} />
}

function Setup({ onStart }: { onStart: (g: LiveGame) => void }) {
  const [mode, setMode] = useState<LiveGame['mode']>('training')
  const [mine, setMine] = useState<Color | 'both'>('white')
  const [rival, setRival] = useState('')
  const [open, setOpen] = useState<LiveGame | null>()
  const [games, setGames] = useState<LiveGame[]>([])
  useEffect(() => {
    loadOpenLive().then(setOpen)
    loadLive().then(setGames)
  }, [])

  const start = (e: Event) => {
    e.preventDefault()
    onStart({ id: `dalvivo-${Date.now()}`, date: Date.now(), mode, mine: mine === 'both' ? undefined : mine, rival: rival.trim(), moves: [], result: '*' })
  }
  const list = games.length > 0 && (
    <section class="chapter">
      <h2>Partite riprese</h2>
      <ul class="list">
        {games.map((g) => (
          <li key={g.id}><a class="story" href={`#/partita/${g.id}`}>
            <strong>{g.rival ? `Contro ${g.rival}` : 'Partita dal vivo'}</strong>
            <span class="year">{g.result === '*' ? 'Interrotta' : g.result === '1/2-1/2' ? '½-½' : g.result}</span>
            <span class="quiet">{day.format(g.date)}, {Math.ceil(g.moves.length / 2)} mosse</span>
          </a></li>
        ))}
      </ul>
    </section>
  )

  if (!isHandheld()) {
    return <><h1>Dal vivo</h1><p>Questa sezione segue una partita su una scacchiera vera con la telecamera. Aprila dal telefono o dal tablet.</p>{list}</>
  }
  return (
    <>
      <h1>Dal vivo</h1>
      <p>Inquadra una scacchiera vera: l'app riconosce le mosse mentre giochi.</p>
      {open && open.moves.length > 0 && (
        <div class="resume">
          <p><strong>Hai una partita in corso</strong>, ferma alla mossa {Math.ceil(open.moves.length / 2)}.</p>
          <div class="actions">
            <button class="primary" onClick={() => onStart(open)}>Riprendi</button>
            <button class="secondary" onClick={async () => { await saveLive(open); await saveOpenLive(null); setOpen(null); setGames(await loadLive()) }}>Chiudila qui</button>
          </div>
        </div>
      )}
      <form class="stack setup" onSubmit={start}>
        <fieldset class="choices">
          <legend>Come vuoi usarla?</legend>
          <label><input type="radio" name="mode" checked={mode === 'training'} onChange={() => setMode('training')} />
            <span><strong>Allenamento</strong><small>Commenta ogni mossa e ti suggerisce la migliore. Usalo da solo o se chi gioca con te è d'accordo.</small></span></label>
          <label><input type="radio" name="mode" checked={mode === 'match'} onChange={() => setMode('match')} />
            <span><strong>Partita</strong><small>Registra in silenzio, senza suggerimenti. I commenti arrivano alla fine.</small></span></label>
        </fieldset>
        <fieldset class="choices inline">
          <legend>Con chi giochi?</legend>
          {([['white', 'Bianco'], ['black', 'Nero'], ['both', 'Tutti e due']] as const).map(([v, label]) => (
            <label key={v}><input type="radio" name="mine" checked={mine === v} onChange={() => setMine(v)} /><span>{label}</span></label>
          ))}
        </fieldset>
        {mine !== 'both' && <>
          <label for="rival">Avversario (facoltativo)</label>
          <input id="rival" value={rival} onInput={(e) => setRival(e.currentTarget.value)} autocomplete="off" />
        </>}
        <button class="primary">Apri la telecamera</button>
      </form>
      {list}
    </>
  )
}

type Stage = 'align' | 'play' | 'end'
const INSET: Point[] = [{ x: 0.2, y: 0.22 }, { x: 0.8, y: 0.22 }, { x: 0.9, y: 0.8 }, { x: 0.1, y: 0.8 }]

function Session({ start, onLeave }: { start: LiveGame; onLeave: () => void }) {
  const camera = useCamera()
  const [moves, setMoves] = useState(start.moves)
  const [stage, setStage] = useState<Stage>('align')
  const [corners, setCorners] = useState(INSET)
  const [rotation, setRotation] = useState<Rotation>(0)
  const [sight, setSight] = useState<Sight>({ state: 'moving' })
  const [notice, setNotice] = useState('')
  const tracker = useRef<Tracker | null>(null)
  const chess = useMemo(() => replay(moves), [moves])
  const training = start.mode === 'training'
  const advice = useCoach(moves, training && stage !== 'end')
  const finished = chess.isCheckmate() || chess.isStalemate() || chess.isInsufficientMaterial()

  const change = (next: string[]) => {
    setMoves(next)
    saveOpenLive({ ...start, moves: next })
    const after = replay(next)
    if (after.isCheckmate() || after.isStalemate() || after.isInsufficientMaterial()) setStage('end')
  }
  const byHand = (next: string[]) => {
    tracker.current?.sync(replay(next).fen())
    setSight({ state: 'still' })
    change(next)
  }
  const latest = useRef({ moves, change })
  latest.current = { moves, change }

  const begin = () => {
    const picture = camera.grab()
    if (!picture) return
    const m = homography(corners.map((p) => ({ x: p.x * picture.width, y: p.y * picture.height })))
    tracker.current = new Tracker(chess.fen(), makeView(m, rotation, picture.width, picture.height))
    shape.current = picture.width / picture.height
    setNotice('')
    setSight({ state: 'moving' })
    setStage('play')
  }
  const matrix = useRef<number[]>([])
  const shape = useRef(0)

  useEffect(() => {
    if (stage !== 'play') return
    let key = ''
    const timer = setInterval(() => {
      const picture = camera.grab()
      if (!picture || !tracker.current) return
      if (Math.abs(picture.width / picture.height - shape.current) > 0.01) {
        setNotice('Hai girato il telefono: rimetti gli angoli sulla scacchiera.')
        setStage('align')
        return
      }
      if (key !== `${picture.width}x${picture.height}`) {
        key = `${picture.width}x${picture.height}`
        matrix.current = homography(corners.map((p) => ({ x: p.x * picture.width, y: p.y * picture.height })))
      }
      const seen = tracker.current.push(flatten(picture, matrix.current))
      if (seen.state === 'move') latest.current.change([...latest.current.moves, ...seen.moves])
      setSight((old) => (JSON.stringify(old) === JSON.stringify(seen) ? old : seen))
    }, 160)
    return () => clearInterval(timer)
  }, [stage])

  const finish = async (result: LiveGame['result']) => {
    const game = { ...start, moves, result }
    await saveLive(game)
    await saveOpenLive(null)
    if (advice?.analysis) await saveAnalysis(game.id, advice.analysis)
    location.hash = `#/partita/${game.id}`
  }

  return (
    <div class={`live ${stage}`}>
      <header class="page-head">
        <button class="back link" onClick={onLeave}><Icon name="back" />Dal vivo</button>
        <h1>{stage === 'align' ? 'Inquadra la scacchiera' : stage === 'end' ? 'Partita finita' : training ? 'Allenamento' : 'Partita'}</h1>
      </header>
      {camera.error && <p class="error" role="alert">{camera.error} <button class="link" onClick={() => { camera.retry(); setStage((s) => (s === 'play' ? 'align' : s)) }}>Riprova</button></p>}
      <div class="live-desk">
        <div class="viewfinder" hidden={stage === 'end'}>
          <video ref={camera.video} playsInline muted autoplay onLoadedMetadata={camera.measure} onResize={camera.measure} aria-label="Immagine della telecamera" />
          {stage === 'align' && camera.size && (
            <Aligner camera={camera} corners={corners} onCorners={setCorners} rotation={rotation} onRotation={setRotation} fresh={moves.length === 0} notice={notice} onReady={begin} />
          )}
          {stage === 'align' && !camera.size && !camera.error && <p class="quiet waiting">Apro la telecamera…</p>}
        </div>
        {stage === 'play' && (
          <Play {...{ start, moves, chess, sight, advice, training }} onMove={(uci) => byHand([...moves, uci])} onUndo={() => byHand(moves.slice(0, -1))}
            onAlign={() => setStage('align')} onEnd={() => (moves.length ? setStage('end') : onLeave())} />
        )}
        {stage === 'end' && (
          <div class="stack">
            {finished ? (
              <>
                <p>{chess.isCheckmate() ? `Scacco matto: vince il ${chess.turn() === 'w' ? 'Nero' : 'Bianco'}.` : 'La partita è patta.'}</p>
                <button class="primary" onClick={() => finish(chess.isCheckmate() ? (chess.turn() === 'w' ? '0-1' : '1-0') : '1/2-1/2')}>Guarda i commenti</button>
              </>
            ) : (
              <>
                <h2>Com'è finita?</h2>
                <div class="actions">
                  <button class="secondary" onClick={() => finish('1-0')}>Vince il Bianco</button>
                  <button class="secondary" onClick={() => finish('0-1')}>Vince il Nero</button>
                  <button class="secondary" onClick={() => finish('1/2-1/2')}>Patta</button>
                  <button class="secondary" onClick={() => finish('*')}>Interrotta</button>
                </div>
              </>
            )}
            <button class="link" onClick={() => { if (finished) byHand(moves.slice(0, -1)); setStage('align') }}>{finished ? 'L’ultima mossa è sbagliata' : 'Continua la partita'}</button>
          </div>
        )}
      </div>
    </div>
  )
}

const CORNER = ['in alto a sinistra', 'in alto a destra', 'in basso a destra', 'in basso a sinistra']

function Aligner({ camera, corners, onCorners, rotation, onRotation, fresh, notice, onReady }: {
  camera: ReturnType<typeof useCamera>; corners: Point[]; onCorners: (c: Point[]) => void; rotation: Rotation
  onRotation: (r: Rotation) => void; fresh: boolean; notice: string; onReady: () => void
}) {
  const { width, height } = camera.size!
  const area = useRef<HTMLDivElement>(null)
  const loupe = useRef<HTMLCanvasElement>(null)
  const [held, setHeld] = useState<number | null>(null)
  const [sure, setSure] = useState<boolean | null>(null)
  const turned = useRef(false)
  const pixels = corners.map((p) => ({ x: p.x * width, y: p.y * height }))
  const valid = validCorners(pixels, width * height * 0.06)

  // Controlla di continuo se i pezzi sono al loro posto e da che lato sta il Bianco.
  useEffect(() => {
    if (!fresh || held !== null) return
    const look = () => {
      const picture = camera.grab()
      if (!picture || !valid) return setSure(null)
      const found = findWhite(flatten(picture, homography(corners.map((p) => ({ x: p.x * picture.width, y: p.y * picture.height })))))
      setSure(found.sure)
      if (found.sure && !turned.current) onRotation(found.rotation)
    }
    look()
    const timer = setInterval(look, 700)
    return () => clearInterval(timer)
  }, [corners, held, fresh, valid])

  const put = (i: number, p: Point) => {
    const clamp = (v: number) => Math.max(0, Math.min(1, v))
    const next = corners.map((c, k) => (k === i ? { x: clamp(p.x), y: clamp(p.y) } : c))
    onCorners(next)
    const ctx = loupe.current?.getContext('2d')
    const side = Math.min(width, height) * 0.16
    if (ctx && camera.video.current) {
      ctx.fillRect(0, 0, 120, 120)
      ctx.drawImage(camera.video.current, next[i].x * width - side / 2, next[i].y * height - side / 2, side, side, 0, 0, 120, 120)
      ctx.strokeStyle = '#f4cf4a'
      ctx.strokeRect(60, 0, 0, 120)
      ctx.strokeRect(0, 60, 120, 0)
    }
  }
  const grip = useRef({ x: 0, y: 0 })
  const where = (e: PointerEvent) => {
    const box = area.current!.getBoundingClientRect()
    return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height }
  }

  const m = valid ? homography(pixels) : null
  const line = (a: Point, b: Point, k: string) => <line key={k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
  // Lato del Bianco: 0 in basso, 1 a sinistra, 2 in alto, 3 a destra.
  const side = [[[0, 8], [8, 8], [8, 7], [0, 7]], [[0, 0], [0, 8], [1, 8], [1, 0]], [[0, 0], [8, 0], [8, 1], [0, 1]], [[8, 0], [8, 8], [7, 8], [7, 0]]][rotation]
  const middle = m && project(m, (side[0][0] + side[2][0]) / 2, (side[0][1] + side[2][1]) / 2)

  return (
    <>
      <div class="overlay" ref={area}>
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          {m && <polygon class="white-side" points={side.map(([u, v]) => { const p = project(m, u, v); return `${p.x},${p.y}` }).join(' ')} />}
          {m && Array.from({ length: 9 }, (_, i) => [line(project(m, i, 0), project(m, i, 8), `c${i}`), line(project(m, 0, i), project(m, 8, i), `r${i}`)])}
          {!m && <polygon class="bad" points={pixels.map((p) => `${p.x},${p.y}`).join(' ')} />}
        </svg>
        {middle && <span class="white-tag" style={{ left: `${(middle.x / width) * 100}%`, top: `${(middle.y / height) * 100}%` }}>Bianco</span>}
        {corners.map((c, i) => (
          <button key={i} class="handle" aria-label={`Angolo ${CORNER[i]}`} style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%` }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              const p = where(e)
              grip.current = { x: c.x - p.x, y: c.y - p.y }
              setHeld(i)
              put(i, c)
            }}
            onPointerMove={(e) => { if (held === i) { const p = where(e); put(i, { x: p.x + grip.current.x, y: p.y + grip.current.y }) } }}
            onPointerUp={() => setHeld(null)} onPointerCancel={() => setHeld(null)}
            onKeyDown={(e) => {
              const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
              if (!d) return
              e.preventDefault()
              put(i, { x: c.x + d[0] * 0.005, y: c.y + d[1] * 0.005 })
            }} />
        ))}
        <canvas ref={loupe} class={`loupe${held !== null && corners[held].x < 0.5 ? ' right' : ''}`} hidden={held === null} width="120" height="120" aria-hidden="true" />
      </div>
      <div class="stack align-help">
        {notice && <p class="error" role="alert">{notice}</p>}
        <p>Appoggia il telefono fermo, più in alto che puoi. Trascina i quattro punti sugli angoli delle 64 case, senza la cornice.</p>
        <p class={sure && valid ? 'good-sign' : 'quiet'} role="status">
          {!valid ? 'I punti sono incrociati o troppo vicini.'
            : !fresh ? 'Rimetti i pezzi come nella partita e controlla che la scritta Bianco sia sul lato giusto.'
            : sure ? 'Vedo i pezzi al loro posto.' : 'Non riconosco ancora la posizione iniziale: controlla gli angoli e la luce.'}
        </p>
        <div class="actions">
          <button class="primary" disabled={!valid} onClick={onReady}>{fresh ? 'Inizia' : 'Continua'}</button>
          <button class="secondary" onClick={() => { turned.current = true; onRotation(((rotation + 1) % 4) as Rotation) }}>Gira il lato del Bianco</button>
        </div>
      </div>
    </>
  )
}

function Play({ start, moves, chess, sight, advice, training, onMove, onUndo, onAlign, onEnd }: {
  start: LiveGame; moves: string[]; chess: Chess; sight: Sight; advice: ReturnType<typeof useCoach>; training: boolean
  onMove: (uci: string) => void; onUndo: () => void; onAlign: () => void; onEnd: () => void
}) {
  const turn: Color = chess.turn() === 'w' ? 'white' : 'black'
  const last = moves.at(-1)
  const ply = advice?.analysis?.plies.at(-1)
  const best = advice?.next?.pv[0]
  const mineToMove = !start.mine || start.mine === turn
  const show = training && mineToMove && best
  const name = (uci: string) => sanIt(new Chess(chess.fen()).move(uci).san)
  const history = chess.history()
  const options = sight.state === 'unclear' ? sight.options : []

  return (
    <div class="live-play">
      <Board fen={chess.fen()} orientation={start.mine ?? 'white'} last={last} verdict={training ? ply?.verdict : undefined} onMove={onMove}
        arrows={show ? [{ uci: best, brush: 'green' }] : []} label={`Posizione letta dalla telecamera. Muove il ${turn === 'white' ? 'Bianco' : 'Nero'}`} />
      <div class="notes">
        <section class={`comment ${sight.state === 'unclear' || sight.state === 'lost' ? 'v-inaccuracy' : training && ply ? `v-${ply.verdict}` : ''}`} aria-live="polite">
          {sight.state === 'lost' ? (
            <>
              <h2>Non vedo più la scacchiera</h2>
              <p>Se qualcosa la copre, toglilo. Se si è mosso il telefono, rimetti a posto gli angoli.</p>
              <button class="primary" onClick={onAlign}>Sistema gli angoli</button>
            </>
          ) : sight.state === 'unclear' ? (
            <>
              <h2>Che mossa ha fatto il {turn === 'white' ? 'Bianco' : 'Nero'}?</h2>
              <p>{options.length ? 'Tocca quella giusta, oppure giocala sulla scacchiera qui sullo schermo.' : 'Non corrisponde a una mossa valida. Controlla i pezzi, o giocala sulla scacchiera qui sullo schermo.'}</p>
              {options.length > 0 && <div class="actions">{options.map((o) => <button key={o} class="secondary" onClick={() => onMove(o)}>{name(o)}</button>)}</div>}
            </>
          ) : training && ply ? (
            <>
              <h2><Badge v={ply.verdict} /><span>{ply.san} <em>è {VERDICTS[ply.verdict].label}</em></span></h2>
              <Said analysis={advice!.analysis!} />
            </>
          ) : (
            <>
              <h2>Muove il {turn === 'white' ? 'Bianco' : 'Nero'}</h2>
              <p>{training && last && !advice ? 'Guardo la mossa…' : last ? `Ultima mossa letta: ${sanIt(history.at(-1)!)}.` : 'Gioca la prima mossa sulla scacchiera e togli la mano: la leggo da sola.'}</p>
            </>
          )}
        </section>
        {show && sight.state !== 'unclear' && sight.state !== 'lost' && (
          <p class="tip"><strong>Mossa consigliata: {name(best)}</strong> <span class="quiet">Valutazione {formatScore(advice!.next!.score)}</span></p>
        )}
        <div class="actions">
          <button class="secondary" disabled={!moves.length} onClick={onUndo}>Annulla mossa</button>
          <button class="secondary" onClick={onAlign}>Sistema gli angoli</button>
          <button class="secondary" onClick={onEnd}>Termina</button>
        </div>
        {history.length > 0 && <p class="quiet scoresheet">{history.map((s, i) => `${i % 2 ? '' : `${i / 2 + 1}. `}${sanIt(s)}`).join(' ')}</p>}
        <p class="quiet">Se una mossa letta è sbagliata, annullala e gioca quella giusta sulla scacchiera dello schermo.</p>
      </div>
    </div>
  )
}

/** Il commento all'ultima mossa: si ricalcola solo quando arriva una nuova analisi. */
function Said({ analysis }: { analysis: Analysis }) {
  return <p>{useMemo(() => commentOn(analysis, analysis.plies.length - 1).text, [analysis])}</p>
}
