import type { Score } from './judge'

export interface Evaluation {
  score: Score
  /** Seguito previsto, in notazione e2e4. */
  pv: string[]
  /** Valutazione della seconda scelta, se esiste. */
  second?: Score
}

/** Una mossa possibile e quanto vale. */
export interface Candidate { uci: string; score: Score }

export interface Evaluator {
  evaluate(fen: string): Promise<Evaluation>
  /** Quante posizioni può valutare insieme. */
  size?: number
}

/** Legge una riga "info" di Stockfish. Il punteggio resta riferito a chi muove. */
export function parseInfo(line: string): (Evaluation & { rank: number }) | null {
  if (!line.startsWith('info ') || /\b(lower|upper)bound\b/.test(line)) return null
  const score = /\bscore (cp|mate) (-?\d+)/.exec(line)
  const pv = /\bpv (.+)$/.exec(line)
  if (!score || !pv) return null
  const value = Number(score[2])
  const rank = Number(/\bmultipv (\d+)/.exec(line)?.[1] ?? 1)
  return { rank, score: score[1] === 'cp' ? { cp: value } : { mate: value }, pv: pv[1].trim().split(/\s+/) }
}

function toWhite(score: Score, fen: string): Score {
  if (fen.split(' ')[1] === 'w') return score
  return 'mate' in score ? { mate: -score.mate } : { cp: -score.cp }
}

// Limiti senza orologio e memoria azzerata: la stessa posizione riceve sempre lo stesso giudizio,
// anche su un telefono lento o occupato.
const DEPTH = 16
const NODES = 500_000

export class Engine implements Evaluator {
  private worker = new Worker(new URL('engine/stockfish.js', document.baseURI))
  private onLine: (line: string) => void = () => {}
  private fail: (e: Error) => void = () => {}
  private ready: Promise<void>

  constructor() {
    this.worker.onmessage = (e) => String(e.data).split('\n').forEach((l) => this.onLine(l))
    this.worker.onerror = () => this.fail(new Error('Il motore di analisi non si è avviato. Ricarica la pagina.'))
    this.ready = this.until('uci', 'uciok').then(() => {
      this.worker.postMessage('setoption name MultiPV value 2')
      return this.until('isready', 'readyok')
    })
    this.ready.catch(() => {})
  }

  private until(command: string, end: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.fail = reject
      this.onLine = (l) => l.startsWith(end) && resolve()
      this.worker.postMessage(command)
    })
  }

  async evaluate(fen: string, nodes = NODES): Promise<Evaluation> {
    await this.ready
    return new Promise((resolve, reject) => {
      let last: Evaluation | null = null
      let second: Score | undefined
      this.fail = reject
      this.onLine = (l) => {
        const info = parseInfo(l)
        if (info?.rank === 1) last = info
        else if (info?.rank === 2) second = info.score
        if (!l.startsWith('bestmove')) return
        if (last) resolve({ score: toWhite(last.score, fen), pv: last.pv, second: second && toWhite(second, fen) })
        else reject(new Error('Il motore non ha valutato la posizione.'))
      }
      this.worker.postMessage('ucinewgame')
      this.worker.postMessage(`position fen ${fen}`)
      this.worker.postMessage(`go depth ${DEPTH} nodes ${nodes}`)
    })
  }

  /** Valuta insieme più mosse della stessa posizione, dalla migliore. Meno preciso di `evaluate`. */
  async candidates(fen: string, lines: number, nodes: number): Promise<Candidate[]> {
    await this.ready
    return new Promise((resolve, reject) => {
      const found = new Map<number, Candidate>()
      this.fail = reject
      this.onLine = (l) => {
        const info = parseInfo(l)
        if (info) found.set(info.rank, { uci: info.pv[0], score: toWhite(info.score, fen) })
        if (!l.startsWith('bestmove')) return
        this.worker.postMessage('setoption name MultiPV value 2')
        // A ricerca interrotta una mossa può comparire in due posti: vale il primo.
        const list = [...found].sort(([a], [b]) => a - b).map(([, c]) => c)
        resolve(list.filter((c, i) => list.findIndex((x) => x.uci === c.uci) === i))
      }
      this.worker.postMessage('ucinewgame')
      this.worker.postMessage(`setoption name MultiPV value ${lines}`)
      this.worker.postMessage(`position fen ${fen}`)
      this.worker.postMessage(`go depth ${DEPTH} nodes ${nodes}`)
    })
  }

  dispose() {
    this.worker.terminate()
    this.fail(new Error('Analisi interrotta.'))
  }
}

/** Più motori in parallelo: una partita intera si analizza più a fondo nello stesso tempo. */
export class EnginePool implements Evaluator {
  readonly size = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2)))
  private engines = Array.from({ length: this.size }, () => new Engine())
  private free = [...this.engines]

  async evaluate(fen: string): Promise<Evaluation> {
    const engine = this.free.pop()
    if (!engine) throw new Error('Troppe posizioni insieme.')
    try {
      return await engine.evaluate(fen)
    } finally {
      this.free.push(engine)
    }
  }

  dispose() {
    this.engines.forEach((e) => e.dispose())
  }
}
