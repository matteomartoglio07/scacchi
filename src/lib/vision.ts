import { Chess, type Move } from 'chess.js'

/** Riconosce le mosse confrontando le 64 case prima e dopo: non serve sapere che pezzo c'è, bastano le regole. */

export interface Point { x: number; y: number }
export interface Picture { data: Uint8ClampedArray; width: number; height: number }
/** Scacchiera raddrizzata: 64 case di N×N punti RGB, riga per riga a partire dall'alto dell'immagine. */
export type Flat = Float32Array
type Matrix = number[]

const N = 10
const CELL = N * N * 3

/** Matrice che porta dalla scacchiera (0..8 da sinistra e dall'alto) all'immagine. Angoli in senso orario da in alto a sinistra. */
export function homography(corners: Point[]): Matrix {
  const from = [[0, 0], [8, 0], [8, 8], [0, 8]]
  const rows = corners.flatMap(({ x, y }, i) => {
    const [u, v] = from[i]
    return [[u, v, 1, 0, 0, 0, -u * x, -v * x, x], [0, 0, 0, u, v, 1, -u * y, -v * y, y]]
  })
  for (let c = 0; c < 8; c++) {
    let best = c
    for (let r = c + 1; r < 8; r++) if (Math.abs(rows[r][c]) > Math.abs(rows[best][c])) best = r
    ;[rows[c], rows[best]] = [rows[best], rows[c]]
    for (let r = 0; r < 8; r++) {
      if (r === c) continue
      const f = rows[r][c] / rows[c][c]
      for (let k = c; k < 9; k++) rows[r][k] -= f * rows[c][k]
    }
  }
  return [...rows.map((r, i) => r[8] / r[i]), 1]
}

export function project(m: Matrix, u: number, v: number): Point {
  const w = m[6] * u + m[7] * v + m[8]
  return { x: (m[0] * u + m[1] * v + m[2]) / w, y: (m[3] * u + m[4] * v + m[5]) / w }
}

/** Vero se i quattro angoli formano un quadrilatero convesso e abbastanza grande. */
export function validCorners(c: Point[], minArea: number): boolean {
  let area = 0
  for (let i = 0; i < 4; i++) {
    const [p, q, r] = [c[i], c[(i + 1) % 4], c[(i + 2) % 4]]
    if ((q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x) <= 0) return false
    area += (p.x * q.y - q.x * p.y) / 2
  }
  return area >= minArea
}

export function flatten(picture: Picture, m: Matrix): Flat {
  const { data, width, height } = picture
  const out = new Float32Array(64 * CELL)
  let o = 0
  for (let cell = 0; cell < 64; cell++) {
    const [col, row] = [cell % 8, cell >> 3]
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        // Quattro campioni per punto, lontano dai bordi della casa: smorza rumore e piccoli spostamenti.
        for (let s = 0; s < 4; s++) {
          const p = project(m, col + 0.08 + (0.84 * (i + 0.25 + 0.5 * (s & 1))) / N, row + 0.08 + (0.84 * (j + 0.25 + 0.5 * (s >> 1))) / N)
          const x = Math.max(0, Math.min(width - 1, Math.round(p.x)))
          const y = Math.max(0, Math.min(height - 1, Math.round(p.y)))
          const k = (y * width + x) * 4
          out[o] += data[k] / 4
          out[o + 1] += data[k + 1] / 4
          out[o + 2] += data[k + 2] / 4
        }
        o += 3
      }
    }
  }
  return out
}

const median = (v: ArrayLike<number>) => Array.from(v).sort((a, b) => a - b)[v.length >> 1]

function lightShift(a: Flat, b: Flat): number[] {
  return [0, 1, 2].map((ch) => {
    const means = Array.from({ length: 64 }, (_, cell) => {
      let sum = 0
      for (let k = cell * CELL + ch; k < (cell + 1) * CELL; k += 3) sum += b[k] - a[k]
      return sum / (N * N)
    })
    return median(means)
  })
}

/** Quanto è cambiata ogni casa, tolto il cambio di luce comune a tutta la scacchiera. */
export function difference(a: Flat, b: Flat): number[] {
  const shift = lightShift(a, b)
  return Array.from({ length: 64 }, (_, cell) => {
    let sum = 0
    for (let k = cell * CELL; k < (cell + 1) * CELL; k++) sum += Math.abs(b[k] - a[k] - shift[k % 3])
    return sum / CELL
  })
}

/** Rotazione: quarti di giro in senso orario del lato del Bianco, 0 = in basso nell'immagine. */
export type Rotation = 0 | 1 | 2 | 3

/** Da casella dell'immagine a casa della scacchiera (0 = a8, 63 = h1). */
export function squareAt(cell: number, rotation: Rotation): number {
  let [c, r] = [cell % 8, cell >> 3]
  // rotation 1: il Bianco è a sinistra, quindi la colonna 0 dell'immagine è la prima traversa.
  for (let i = 0; i < rotation; i++) [c, r] = [r, 7 - c]
  return r * 8 + c
}

/** Cerca il lato del Bianco nella posizione iniziale. `sure` è falso se i pezzi non sembrano al loro posto. */
export function findWhite(flat: Flat): { rotation: Rotation; sure: boolean } {
  const light: number[] = []
  const busy: number[] = []
  for (let cell = 0; cell < 64; cell++) {
    const v: number[] = []
    for (let k = cell * CELL; k < (cell + 1) * CELL; k += 3) v.push((flat[k] + flat[k + 1] + flat[k + 2]) / 3)
    const mean = v.reduce((a, b) => a + b, 0) / v.length
    light.push(mean)
    busy.push(Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length))
  }
  const avg = (of: number[], keep: (c: number, r: number) => boolean) => {
    const v = of.filter((_, i) => keep(i % 8, i >> 3))
    return v.reduce((a, b) => a + b, 0) / v.length
  }
  // Le due traverse più esterne sono piene, le quattro centrali vuote.
  const rows = avg(busy, (_, r) => r < 2 || r > 5) / (avg(busy, (_, r) => r > 2 && r < 5) + 1)
  const cols = avg(busy, (c) => c < 2 || c > 5) / (avg(busy, (c) => c > 2 && c < 5) + 1)
  const upright = rows >= cols
  const near = avg(light, (c, r) => (upright ? r > 5 : c < 2))
  const far = avg(light, (c, r) => (upright ? r < 2 : c > 5))
  const rotation: Rotation = upright ? (near >= far ? 0 : 2) : near >= far ? 1 : 3
  return { rotation, sure: Math.max(rows, cols) > 1.35 && Math.abs(near - far) > 12 }
}

/** Altezza dei pezzi in case, con le proporzioni dei set da torneo. */
const TALL: Record<string, number> = { p: 0.85, r: 0.95, n: 1.05, b: 1.25, q: 1.5, k: 1.7 }
const PIXELS = 64 * N * N

/** Punti della scacchiera raddrizzata coperti da un pezzo, per casa e per tipo. */
export interface View {
  rotation: Rotation
  /** Indice: casa * 6 + tipo. */
  masks: Uint16Array[]
  /** Vicinanza di ogni casa alla telecamera (ordinata nell'immagine). */
  near: number[]
}
const TYPES = 'prnbqk'

/** Direzione verticale nell'immagine: dai quattro angoli si ricava dove sta la telecamera. */
function vertical(m: Matrix, width: number, height: number): [number, number, number] {
  const [cx, cy] = [width / 2, height / 2]
  const a = [m[0] - cx * m[6], m[3] - cy * m[6], m[6]]
  const b = [m[1] - cx * m[7], m[4] - cy * m[7], m[7]]
  const long = Math.max(width, height)
  // Le due direzioni della scacchiera sono perpendicolari e lunghe uguali: ne esce la focale, se la vista è abbastanza inclinata.
  const eq = [[a[2] * b[2], -(a[0] * b[0] + a[1] * b[1])], [a[2] ** 2 - b[2] ** 2, b[0] ** 2 + b[1] ** 2 - a[0] ** 2 - a[1] ** 2]]
  const f2 = (eq[0][0] * eq[0][1] + eq[1][0] * eq[1][1]) / (eq[0][0] ** 2 + eq[1][0] ** 2 || 1e-12)
  const guess = Math.sqrt(Math.max(0, f2)) / long
  const f = (guess > 0.6 && guess < 1.6 ? guess : 0.85) * long
  const [p, q] = [[a[0] / f, a[1] / f, a[2]], [b[0] / f, b[1] / f, b[2]]]
  const size = (Math.hypot(...p) + Math.hypot(...q)) / 2
  // v cresce verso il basso, quindi il verso che esce dal tavolo è quello opposto al prodotto.
  const n = [q[1] * p[2] - q[2] * p[1], q[2] * p[0] - q[0] * p[2], q[0] * p[1] - q[1] * p[0]].map((v) => v / size)
  return [f * n[0] + cx * n[2], f * n[1] + cy * n[2], n[2]]
}

export function makeView(m: Matrix, rotation: Rotation, width: number, height: number): View {
  const z = vertical(m, width, height)
  const at = (u: number, v: number, h: number): Point => {
    const w = m[6] * u + m[7] * v + m[8] + h * z[2]
    return { x: (m[0] * u + m[1] * v + m[2] + h * z[0]) / w, y: (m[3] * u + m[4] * v + m[5] + h * z[1]) / w }
  }
  const spots: Point[] = []
  for (let cell = 0; cell < 64; cell++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    spots.push(project(m, (cell % 8) + 0.08 + (0.84 * (i + 0.5)) / N, (cell >> 3) + 0.08 + (0.84 * (j + 0.5)) / N))
  }
  const masks: Uint16Array[] = []
  const near: number[] = []
  for (let cell = 0; cell < 64; cell++) {
    const [u, v] = [(cell % 8) + 0.5, (cell >> 3) + 0.5]
    const square = squareAt(cell, rotation)
    const foot = at(u, v, 0)
    near[square] = 1 / (m[6] * u + m[7] * v + m[8]) // il denominatore cresce con la distanza
    const [e, g] = [at(u + 0.3, v, 0), at(u, v + 0.3, 0)]
    const r = (Math.hypot(e.x - foot.x, e.y - foot.y) + Math.hypot(g.x - foot.x, g.y - foot.y)) / 2
    ;[...TYPES].forEach((type, k) => {
      const head = at(u, v, TALL[type])
      const [dx, dy] = [head.x - foot.x, head.y - foot.y]
      const len = dx * dx + dy * dy || 1
      const hit: number[] = []
      spots.forEach((s, i) => {
        const t = Math.max(0, Math.min(1, ((s.x - foot.x) * dx + (s.y - foot.y) * dy) / len))
        if (Math.hypot(s.x - foot.x - t * dx, s.y - foot.y - t * dy) < r * (1 - 0.35 * t)) hit.push(i)
      })
      masks[square * 6 + k] = Uint16Array.from(hit)
    })
  }
  return { rotation, masks, near }
}

export interface Change {
  /** Quanto è cambiato ogni punto, da 0 a 1. */
  level: Float32Array
  /** Come `level`, ma le variazioni che sembrano ombre contano meno. */
  solid: Float32Array
  /** Case (dell'immagine) cambiate in modo evidente. */
  cells: number
  before: Flat
  after: Flat
}

export function compare(a: Flat, b: Flat): Change {
  const shift = lightShift(a, b)
  const raw = new Float32Array(PIXELS)
  const shade = new Uint8Array(PIXELS)
  for (let i = 0; i < PIXELS; i++) {
    let [sum, min, max] = [0, 9, 0]
    for (let c = 0; c < 3; c++) {
      const [x, y] = [a[i * 3 + c], b[i * 3 + c] - shift[c]]
      sum += Math.abs(y - x)
      const ratio = (y + 8) / (x + 8)
      min = Math.min(min, ratio)
      max = Math.max(max, ratio)
    }
    raw[i] = sum / 3
    shade[i] = max - min < 0.14 && min > 0.62 && max < 1.6 ? 1 : 0
  }
  // La maggior parte della scacchiera è ferma: la mediana misura il rumore della telecamera.
  const sorted = raw.slice().sort()
  const floor = Math.max(5, sorted[PIXELS / 2] * 2.5)
  const strong = sorted[Math.floor(PIXELS * 0.99)]
  const high = Math.max(floor * 2.2, strong * 0.22)
  const level = raw.map((d) => Math.max(0, Math.min(1, (d - floor) / (high - floor))))
  const solid = level.map((v, i) => (shade[i] ? v * 0.35 : v))
  let cells = 0
  for (let cell = 0; cell < 64; cell++) {
    let sum = 0
    for (let k = 0; k < N * N; k++) sum += solid[cell * N * N + k]
    if (sum > 0.3 * N * N) cells++
  }
  // L'immagine nuova con la luce di quella vecchia, per confrontare i colori.
  const after = b.map((v, i) => v - shift[i % 3])
  return { level, solid, cells, before: a, after }
}

const index = (sq: string) => (8 - Number(sq[1])) * 8 + sq.charCodeAt(0) - 97
type Pieces = string[]

function piecesOf(fen: string): Pieces {
  return fen.split(' ')[0].replace(/\d/g, (d) => '.'.repeat(Number(d))).replaceAll('/', '').split('')
}
function apply(before: Pieces, m: Move): Pieces {
  const next = [...before]
  const [from, to] = [index(m.from), index(m.to)]
  next[to] = m.promotion ? (m.color === 'w' ? m.promotion.toUpperCase() : m.promotion) : next[from]
  next[from] = '.'
  if (m.isEnPassant()) next[(from & ~7) | (to & 7)] = '.'
  if (m.isKingsideCastle()) [next[to - 1], next[to + 1]] = [next[to + 1], '.']
  if (m.isQueensideCastle()) [next[to + 1], next[to - 2]] = [next[to - 2], '.']
  return next
}

interface Guess { moves: string[]; cost: number; squares: number; weakest: number }
export interface Match {
  /** Mosse sicure (una, o due se ne è sfuggita una). */
  moves?: string[]
  /** Possibilità da proporre se non è chiaro. */
  options: string[]
  changed: number
}

/** Trova le mosse legali che spiegano meglio i punti cambiati. */
export function matchMoves(fen: string, change: Change, view: View): Match {
  const changed = change.cells
  const { level, solid, before, after } = change
  const start = piecesOf(fen)
  const mask = (square: number, piece: string) => view.masks[square * 6 + TYPES.indexOf(piece.toLowerCase())]

  // Per ogni punto, quanto è vicino il pezzo più vicino che lo copre: ciò che sta dietro non si vede.
  const front = new Float32Array(PIXELS)
  start.forEach((piece, sq) => {
    if (piece !== '.') for (const i of mask(sq, piece)) front[i] = Math.max(front[i], view.near[sq])
  })
  // Colori imparati dalla posizione nota: pezzi bianchi, pezzi neri, case chiare e case scure vuote.
  const ink = { w: [0, 0, 0, 0], b: [0, 0, 0, 0], light: [0, 0, 0, 0], dark: [0, 0, 0, 0] }
  const add = (to: number[], i: number) => { for (let c = 0; c < 3; c++) to[c] += before[i * 3 + c]; to[3]++ }
  const field = (sq: number) => (((sq >> 3) + sq) % 2 ? 'dark' : 'light')
  start.forEach((piece, sq) => {
    if (piece === '.') { for (const i of mask(sq, 'p')) if (!front[i]) add(ink[field(sq)], i) }
    else for (const i of mask(sq, piece)) if (front[i] <= view.near[sq] + 1e-9) add(ink[piece < 'a' ? 'w' : 'b'], i)
  })
  const gap = (i: number, tone: number[]) => Math.hypot(...[0, 1, 2].map((c) => after[i * 3 + c] - tone[c] / tone[3]))
  /** Scende verso 0 se la casa d'arrivo ha chiaramente il colore di una casa vuota: era solo un'ombra. */
  const landed = (sq: number, piece: string) => {
    const [own, empty] = [ink[piece < 'a' ? 'w' : 'b'], ink[field(sq)]]
    if (!own[3] || !empty[3]) return 1
    let [sum, n] = [0, 0]
    for (const i of mask(sq, 'p')) {
      const [a, b] = [gap(i, own), gap(i, empty)]
      sum += b / (a + b + 1e-6)
      n++
    }
    return Math.max(0, Math.min(1, (sum / n - 0.25) / 0.15))
  }
  const seen = new Map<number, number>()
  /** Parte visibile e cambiata della sagoma, da 0 a 1. */
  const evidence = (sq: number, piece: string, arrives = false): number => {
    const id = sq * 6 + TYPES.indexOf(piece.toLowerCase())
    const key = id + (arrives ? (piece < 'a' ? 1000 : 2000) : 0)
    let v = seen.get(key)
    if (v === undefined) {
      let [sum, n] = [0, 0]
      const m = view.masks[id]
      for (const i of m) if (front[i] <= view.near[sq] + 1e-9) { sum += level[i]; n++ }
      v = n < m.length * 0.15 ? 0.6 : Math.min(1, sum / n / 0.55)
      if (arrives) v *= landed(sq, piece)
      seen.set(key, v)
    }
    return v
  }
  let total = 0
  for (const v of solid) total += v
  const unit = Math.max(20, median(view.masks.map((m) => m.length)))
  const stamp = new Int32Array(PIXELS)
  let turn = 0
  const weigh = (moves: string[], end: Pieces): Guess => {
    turn++
    let missing = 0
    let squares = 0
    let weakest = 1
    let explained = 0
    for (let sq = 0; sq < 64; sq++) {
      if (end[sq] === start[sq]) continue
      // Se un pezzo ne sostituisce un altro cambia il colore: basta la sagoma del nuovo arrivato.
      const e = end[sq] === '.' ? evidence(sq, start[sq]) : evidence(sq, end[sq], true)
      missing += 1 - e
      squares++
      weakest = Math.min(weakest, e)
      for (const piece of [start[sq], end[sq]]) {
        if (piece === '.') continue
        for (const i of mask(sq, piece)) if (stamp[i] !== turn) { stamp[i] = turn; explained += solid[i] }
      }
    }
    return { moves, squares, weakest, cost: missing * 1.2 + (total - explained) / unit }
  }

  const guesses: Guess[] = []
  const chess = new Chess(fen)
  const first = chess.moves({ verbose: true }).filter((m) => !m.promotion || m.promotion === 'q')
  if (!first.length) return { options: [], changed }
  const boards = first.map((m) => apply(start, m))
  first.forEach((m, i) => guesses.push(weigh([m.lan], boards[i])))
  const rank = () => guesses.sort((a, b) => a.cost - b.cost)
  rank()
  // Sicura solo se spiega quasi tutto, stacca la seconda scelta e ogni casa coinvolta è davvero cambiata.
  const clear = () => {
    const [best, next] = guesses
    if (best.cost > 1.1 * best.squares || best.weakest < 0.3) return false
    return !next || (next.cost - best.cost > 0.15 && best.cost < next.cost * 0.9)
  }
  // La torre si è mossa ma anche la casa del re è cambiata: è probabile un arrocco, meglio chiedere.
  const castle = first.find((m) => (m.isKingsideCastle() || m.isQueensideCastle()) && guesses[0].moves[0].startsWith((m.isKingsideCastle() ? 'h' : 'a') + m.from[1]))
  if (castle && evidence(index(castle.from), start[index(castle.from)]) > 0.35) {
    return { options: [...new Set([castle.lan, ...guesses.slice(0, 2).map((g) => g.moves[0])])], changed }
  }
  const single = guesses[0]
  // Se resta parecchio di non spiegato, prima di accettare si provano anche due mosse di fila.
  const tidy = single.cost < 0.9 || changed < 3
  if (tidy && clear()) return { moves: single.moves, options: [], changed }
  const options = guesses.slice(0, 3).filter((g) => g.cost < 3.5).map((g) => g.moves[0])
  // Forse ne sono state giocate due di fila mentre la mano copriva la scacchiera.
  if (changed > 1) {
    first.forEach((m, i) => {
      if (evidence(index(m.from), start[index(m.from)]) < 0.4) return
      for (const r of new Chess(m.after).moves({ verbose: true })) {
        if ((r.promotion && r.promotion !== 'q') || evidence(index(r.from), boards[i][index(r.from)]) < 0.4) continue
        guesses.push(weigh([m.lan, r.lan], apply(boards[i], r)))
      }
    })
    rank()
    const double = guesses.find((g) => g.moves.length === 2)
    // Due mosse solo se spiegano molto più di una.
    if (double && single.cost - double.cost < 0.8) {
      const ones = guesses.filter((g) => g.moves.length === 1)
      guesses.splice(0, guesses.length, ...ones)
    }
    if (clear()) return { moves: guesses[0].moves, options: [], changed }
  }
  return { options, changed }
}

export type Sight =
  | { state: 'moving' | 'still' }
  | { state: 'move'; moves: string[] }
  | { state: 'unclear'; options: string[] }
  | { state: 'lost' }

/** Immagini ferme di seguito prima di leggere la posizione (circa 6 al secondo). */
const STILL = 4
const PATIENCE = 18

/** Segue la partita immagine dopo immagine. */
export class Tracker {
  private reference: Flat | null = null
  private previous: Flat | null = null
  private still = 0
  private puzzled = 0
  private noise = 1
  private last = ''
  private doubt: Sight = { state: 'still' }
  private steady: Flat | null = null

  constructor(public fen: string, private view: View) {}

  /** Dopo una correzione a mano: la prossima immagine ferma diventa quella di confronto. */
  sync(fen: string) {
    this.fen = fen
    this.reference = null
    this.still = this.puzzled = 0
    this.last = ''
  }

  push(frame: Flat): Sight {
    const previous = this.previous
    this.previous = frame
    if (!previous) return { state: 'moving' }
    const motion = difference(previous, frame)
    const quiet = median(motion)
    const floor = Math.max(5, this.noise * 3)
    if (Math.max(...motion) > floor * 1.3) {
      this.still = 0
      this.last = ''
      this.doubt = { state: 'still' }
      this.steady = null
      return { state: 'moving' }
    }
    // La media delle immagini ferme ha molto meno rumore di una sola.
    this.steady = this.steady ? this.steady.map((v, i) => v + (frame[i] - v) / Math.min(8, this.still + 1)) : frame.slice()
    this.noise = this.noise * 0.9 + quiet * 0.1
    if (++this.still < STILL) return { state: 'moving' }
    if (!this.reference) {
      this.reference = this.steady.slice()
      return { state: 'still' }
    }

    const cells = difference(this.reference, this.steady)
    const rest = Math.max(6, this.noise * 1.8)
    if (Math.max(...cells) < rest) {
      // Segue lentamente la luce che cambia.
      for (let i = 0; i < frame.length; i++) this.reference[i] += (this.steady[i] - this.reference[i]) * 0.1
      this.puzzled = 0
      return { state: 'still' }
    }
    // La ricerca costa: si ripete solo ogni due immagini ferme.
    if (this.still % 2) return this.doubt
    // Se cambia quasi tutto si è mosso il telefono, o qualcosa copre la scacchiera.
    const wide = cells.filter((d) => d > rest * 1.3).length > 24
    const match: Match = wide ? { options: [], changed: 64 } : matchMoves(this.fen, compare(this.reference, this.steady), this.view)
    if (match.moves) {
      const key = match.moves.join()
      if (key !== this.last) {
        this.last = key
        return { state: 'still' }
      }
      const chess = new Chess(this.fen)
      match.moves.forEach((m) => chess.move(m))
      this.fen = chess.fen()
      this.reference = this.steady.slice()
      this.puzzled = 0
      this.last = ''
      return { state: 'move', moves: match.moves }
    }
    this.last = ''
    this.puzzled += 2
    if (this.puzzled < PATIENCE) return { state: 'still' }
    this.doubt = wide ? { state: 'lost' } : { state: 'unclear', options: match.options }
    return this.doubt
  }
}
