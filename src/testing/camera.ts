import type { Picture, Point } from '../lib/vision'

/** Telecamera finta per le prove: disegna in prospettiva una scacchiera con pezzi in rilievo. */
export interface Scene {
  width: number
  height: number
  /** Posizione della telecamera: gradi sopra il tavolo e giro attorno alla scacchiera (0 = dietro al Bianco). */
  elevation: number
  around: number
  distance: number
  noise: number
  light: number
  hand?: Point
  seed: number
}
export const scene = (over: Partial<Scene> = {}): Scene =>
  ({ width: 480, height: 360, elevation: 60, around: 0, distance: 15, noise: 4, light: 1, seed: 1, ...over })

type V3 = [number, number, number]
const HEIGHT: Record<string, number> = { p: 0.9, r: 1, n: 1.15, b: 1.35, q: 1.6, k: 1.8 }
const WIDTH: Record<string, number> = { p: 0.27, r: 0.32, n: 0.32, b: 0.3, q: 0.34, k: 0.35 }

function lens(s: Scene) {
  const [e, a] = [(s.elevation * Math.PI) / 180, (s.around * Math.PI) / 180]
  // Piano: x verso destra (colonne a-h), y verso l'ottava traversa, z in alto; centro in 0,0.
  const eye: V3 = [Math.sin(a) * Math.cos(e) * s.distance, -Math.cos(a) * Math.cos(e) * s.distance, Math.sin(e) * s.distance]
  const f = eye.map((v) => -v / s.distance) as V3
  const right: V3 = [Math.cos(a), Math.sin(a), 0]
  const up: V3 = [right[1] * f[2] - right[2] * f[1], right[2] * f[0] - right[0] * f[2], right[0] * f[1] - right[1] * f[0]]
  const dot = (p: V3, q: V3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
  const zoom = s.height * 1.25
  const eyeDot = (p: V3): V3 => [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]
  return {
    eye, f, right, up, zoom,
    to(p: V3) {
      const d = eyeDot(p)
      const z = dot(d, f)
      return { x: s.width / 2 + (zoom * dot(d, right)) / z, y: s.height / 2 - (zoom * dot(d, up)) / z, z }
    },
  }
}

/** Angoli nell'immagine, in senso orario da quello in alto a sinistra. */
export function corners(s: Scene): Point[] {
  const { to } = lens(s)
  const all = ([[-4, 4, 0], [4, 4, 0], [4, -4, 0], [-4, -4, 0]] as V3[]).map(to)
  const turn = Math.round((((s.around % 360) + 360) % 360) / 90) % 4
  return [0, 1, 2, 3].map((i) => all[(i + 4 - turn + 0) % 4]).map(({ x, y }) => ({ x, y }))
}

const drawn = new Map<string, Float32Array>()

/** Scatta una foto: il disegno si riusa, il rumore cambia a ogni scatto. */
export function shoot(fen: string, s: Scene): Picture {
  const { width, height } = s
  const key = JSON.stringify([fen.split(' ')[0], { ...s, seed: 0, noise: 0, light: 0 }])
  let img = drawn.get(key)
  if (!img) {
    if (drawn.size > 4) drawn.clear()
    drawn.set(key, (img = draw(fen, s)))
  }
  const data = new Uint8ClampedArray(width * height * 4)
  let seed = s.seed * 7919 + 13
  for (let i = 0; i < width * height; i++) {
    for (let c = 0; c < 3; c++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      data[i * 4 + c] = img[i * 3 + c] * s.light + ((seed / 0x7fffffff) * 2 - 1) * s.noise * 2
    }
    data[i * 4 + 3] = 255
  }
  return { data, width, height }
}

function draw(fen: string, s: Scene): Float32Array {
  const { width, height } = s
  const L = lens(s)
  const img = new Float32Array(width * height * 3)
  const set = (x: number, y: number, r: number, g: number, b: number) => {
    const k = (y * width + x) * 3
    img[k] = r; img[k + 1] = g; img[k + 2] = b
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [dx, dy] = [(x - width / 2) / L.zoom, (height / 2 - y) / L.zoom]
      const ray = [0, 1, 2].map((i) => L.f[i] + dx * L.right[i] + dy * L.up[i])
      const t = -L.eye[2] / ray[2]
      const [bx, by] = [L.eye[0] + t * ray[0], L.eye[1] + t * ray[1]]
      if (ray[2] < 0 && Math.abs(bx) < 4 && Math.abs(by) < 4) {
        const light = (Math.floor(bx + 4) + Math.floor(by + 4)) % 2 === 1
        light ? set(x, y, 222, 200, 165) : set(x, y, 138, 96, 62)
      } else set(x, y, 105, 100, 98)
    }
  }
  const pieces = fen.split(' ')[0].replace(/\d/g, (d) => '.'.repeat(Number(d))).replaceAll('/', '').split('')
    .map((piece, i) => ({ piece, x: (i % 8) - 3.5, y: 3.5 - (i >> 3) })).filter((v) => v.piece !== '.')
    .map((v) => ({ ...v, z: L.to([v.x, v.y, 0]).z })).sort((a, b) => b.z - a.z)
  // Ombre a destra dei pezzi.
  for (const { piece, x, y } of pieces) {
    const h = HEIGHT[piece.toLowerCase()]
    for (let k = 0; k <= 1; k += 0.05) {
      const p = L.to([x + 0.25 + k * h * 0.35, y, 0])
      const r = (0.24 * L.zoom) / p.z
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        const [u, v] = [Math.round(p.x + i), Math.round(p.y + j)]
        if (i * i + j * j > r * r || u < 0 || v < 0 || u >= width || v >= height) continue
        const q = (v * width + u) * 3
        if (img[q] > 130 || img[q] === 138) { img[q] *= 0.93; img[q + 1] *= 0.93; img[q + 2] *= 0.93 }
      }
    }
  }
  for (const { piece, x, y } of pieces) {
    const kind = piece.toLowerCase()
    const white = piece !== kind
    for (let k = 0; k <= 1; k += 0.02) {
      const p = L.to([x, y, k * HEIGHT[kind]])
      const r = (WIDTH[kind] * (1 - 0.45 * k + (k > 0.8 ? 0.15 : 0)) * L.zoom) / p.z
      for (let j = -r * 0.8; j <= r * 0.8; j++) for (let i = -r; i <= r; i++) {
        const [u, v] = [Math.round(p.x + i), Math.round(p.y + j)]
        if ((i * i) / (r * r) + (j * j) / (r * r * 0.64) > 1 || u < 0 || v < 0 || u >= width || v >= height) continue
        const shade = 1 - 0.3 * (i / r) - 0.12 * (1 - k)
        white ? set(u, v, 214 * shade, 190 * shade, 150 * shade) : set(u, v, 62 * shade, 48 * shade, 42 * shade)
      }
    }
  }
  if (s.hand) {
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const [dx, dy] = [(x - s.hand.x) / 55, (y - s.hand.y) / 38]
      if (dx * dx + dy * dy < 1 || (y > s.hand.y && Math.abs(x - s.hand.x - (y - s.hand.y) * 0.3) < 28)) set(x, y, 205, 150, 125)
    }
  }
  return img
}
