import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { corners, scene, shoot } from '../testing/camera'
import { findWhite, flatten, homography, project, makeView, squareAt, Tracker, validCorners, type Rotation } from './vision'

const START = new Chess().fen()

describe('geometria', () => {
  const c = [{ x: 10, y: 20 }, { x: 210, y: 10 }, { x: 250, y: 200 }, { x: 0, y: 190 }]
  it('porta gli angoli della scacchiera sugli angoli scelti', () => {
    const m = homography(c)
    ;[[0, 0], [8, 0], [8, 8], [0, 8]].forEach(([u, v], i) => {
      expect(project(m, u, v).x).toBeCloseTo(c[i].x)
      expect(project(m, u, v).y).toBeCloseTo(c[i].y)
    })
  })
  it('rifiuta angoli incrociati o troppo vicini', () => {
    expect(validCorners(c, 1000)).toBe(true)
    expect(validCorners([c[1], c[0], c[2], c[3]], 1000)).toBe(false)
    expect(validCorners(c, 1e6)).toBe(false)
  })
  it('conosce le case da ogni lato', () => {
    expect(squareAt(0, 0)).toBe(0) // a8
    expect(squareAt(0, 2)).toBe(63) // h1
    // Bianco a sinistra: in alto a sinistra c'è a1.
    expect(squareAt(0, 1)).toBe(56)
    expect(squareAt(0, 3)).toBe(7)
  })
})

describe('lato del Bianco', () => {
  it.each([[0, 0], [90, 1], [180, 2], [270, 3]] as [number, Rotation][])('telecamera a %i gradi', (around, rotation) => {
    const s = scene({ around })
    expect(findWhite(flatten(shoot(START, s), homography(corners(s))))).toEqual({ rotation, sure: true })
  })
  it('non è sicuro con la scacchiera vuota', () => {
    const s = scene()
    expect(findWhite(flatten(shoot('8/8/8/8/8/8/8/8 w - - 0 1', s), homography(corners(s)))).sure).toBe(false)
  })
})

describe('mosse incomplete', () => {
  const s = scene()
  const m = homography(corners(s))
  const see = (fen: string, seed: number) => flatten(shoot(fen, { ...s, seed }), m)
  it('un pezzo solo sollevato non è una mossa', () => {
    const fen = '4k3/8/8/8/8/8/PPP5/K7 w - - 0 1' // il re ha una sola mossa, i pedoni sei
    const tracker = new Tracker(fen, makeView(m, 0, s.width, s.height))
    for (let i = 0; i < 6; i++) tracker.push(see(fen, i))
    const states = Array.from({ length: 30 }, (_, i) => tracker.push(see('4k3/8/8/8/8/8/PPP5/8 w - - 0 1', i + 9)).state)
    expect(states).not.toContain('move')
    expect(tracker.fen).toBe(fen)
  })
  it('avvisa se la scacchiera si sposta', () => {
    const tracker = new Tracker(START, makeView(m, 0, s.width, s.height))
    for (let i = 0; i < 6; i++) tracker.push(see(START, i))
    const states = Array.from({ length: 30 }, (_, i) => tracker.push(flatten(shoot(START, { ...s, around: 12, seed: i }), m)).state)
    expect(states).toContain('lost')
    expect(states).not.toContain('move')
  })
})
