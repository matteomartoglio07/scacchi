import fs from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { playLine } from './comment'
import { motifs } from './motifs'
import { newProgress, type Puzzle } from './puzzles'
import {
  buildSession, correction, diagnose, flipColors, flipMoveColors, flipMoveSides, flipSides, groupOf, isDue, isMastered,
  mergeMistakes, punishment, reviewed, SESSION, weaknesses, type Mistake,
} from './training'

const puzzles: Puzzle[] = JSON.parse(fs.readFileSync('public/data/puzzles.json', 'utf8'))
  .map(([id, fen, last, solution, rating, themes]: any) => ({ id, fen, last, solution: solution.split(' '), rating, themes: themes.split(' ') }))
const start = (p: Puzzle) => playLine(p.fen, [p.last])[0].after

const mistake = (over: Partial<Mistake> = {}): Mistake => ({
  id: 'g1-5', gameId: 'g1', date: 100, fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', best: 'd1d8', played: 'h3', uci: 'h2h3', versus: 'Anna',
  line: ['d1d8'], reply: ['g8f8'], role: 'missed', themes: ['backRankMate', 'mateIn1'], ...over,
})

describe('riconoscimento dei temi', () => {
  // Confronto con le etichette di Lichess: chi si allena deve ricevere il tema giusto.
  const sample = puzzles.filter((_, i) => i % 6 === 0)
  const guesses = sample.map((p) => ({ got: motifs(start(p), p.solution), truth: p.themes }))
  it.each([['fork', 0.9], ['pin', 0.8], ['skewer', 0.8], ['discoveredAttack', 0.8], ['backRankMate', 0.85], ['mateIn1', 0.99], ['hangingPiece', 0.7]])('%s', (theme, least) => {
    const said = guesses.filter((g) => g.got.includes(theme))
    expect(said.length).toBeGreaterThan(5)
    expect(said.filter((g) => g.truth.includes(theme)).length / said.length).toBeGreaterThanOrEqual(least)
  })
})

describe('diagnosi', () => {
  it('uno scambio alla pari non è una tattica subita', () => {
    const c = new Chess()
    for (const m of ['e4', 'd5']) c.move(m)
    const move = c.move('exd5')
    expect(diagnose({ color: 'white', fenBefore: move.before, fen: move.after, uci: 'e4d5', score: { cp: 0 }, bestLine: ['e4d5', 'd8d5', 'b1c3', 'd5a5', 'd2d4'], replyLine: ['d8d5'] }, { cp: 0 }))
      .toEqual({ role: 'quiet', themes: [] })
  })
  it('un pezzo regalato è una tattica subita', () => {
    const fen = '3qk3/8/8/8/8/8/4N3/3QK3 w - - 0 1'
    const move = playLine(fen, ['e2d4'])[0]
    const free = move.after.replace('3QK3', '4K3')
    const d = diagnose({ color: 'white', fenBefore: fen.replace('3QK3', '4K3'), fen: free, uci: 'e2d4', score: { cp: -900 }, bestLine: ['e1f1'], replyLine: ['d8d4'] }, { cp: -500 })
    expect(d).toEqual({ role: 'allowed', themes: ['hangingPiece'] })
  })
  it('un matto non visto è un’occasione mancata', () => {
    const m = mistake()
    const after = playLine(m.fen, ['h2h3'])[0].after
    const d = diagnose({ color: 'white', fenBefore: m.fen, fen: after, uci: 'h2h3', score: { cp: 400 }, bestLine: ['d1d8'], replyLine: ['h7h6'] }, { mate: 1 })
    expect(d.role).toBe('missed')
    expect(d.themes[0]).toBe('backRankMate')
  })
})

describe('posizioni ricreate', () => {
  it('la soluzione resta valida a colori invertiti e allo specchio', () => {
    let mirrored = 0
    for (const p of puzzles.filter((_, i) => i % 40 === 0)) {
      const fen = start(p)
      const plain = playLine(fen, p.solution).map((m) => m.san.replace(/[a-h1-8]/g, ''))
      const colors = playLine(flipColors(fen), p.solution.map(flipMoveColors))
      expect(colors.map((m) => m.san.replace(/[a-h1-8]/g, ''))).toEqual(plain)
      expect(flipColors(flipColors(fen))).toBe(fen)
      const sides = flipSides(fen)
      if (!sides) continue
      mirrored++
      expect(playLine(sides, p.solution.map(flipMoveSides))).toHaveLength(plain.length)
    }
    expect(mirrored).toBeGreaterThan(20)
  })
  it('chi può arroccare non si mette allo specchio', () => expect(flipSides(new Chess().fen())).toBeNull())
  it('il ripasso cambia la posizione e torna alla fine quella vera', () => {
    const fens = [0, 1, 2, 3].map((level) => correction(mistake({ level })).puzzle.fen)
    expect(new Set(fens).size).toBe(3)
    expect(fens[3]).toBe(fens[0])
    for (const level of [0, 1, 2, 3]) {
      const { puzzle } = correction(mistake({ level }))
      expect(playLine(puzzle.fen, puzzle.solution)[0].san).toMatch(/^R..#$/)
    }
  })
})

describe('ripasso', () => {
  it('si allontana quando riesce e ricomincia quando no', () => {
    let m = mistake()
    m = reviewed(m, true, 0)
    expect(m.due).toBe(864e5)
    expect(isDue(m, 1000)).toBe(false)
    m = reviewed(m, true, 0)
    expect(m.due).toBe(3 * 864e5)
    expect(reviewed(m, false, 0).level).toBe(0)
    m = reviewed(reviewed(m, true, 0), true, 0)
    expect(isMastered(m)).toBe(true)
    expect(isDue(m, 1e15)).toBe(false)
  })
  it('una nuova analisi non cancella i progressi, neanche quelli delle prime versioni', () => {
    const old = [mistake({ level: 2, due: 50 }), mistake({ id: 'g2-1', gameId: 'g2', solved: true, level: undefined })]
    const next = mergeMistakes(old, 'g1', [mistake(), mistake({ id: 'g1-9' })])
    expect(next.find((m) => m.id === 'g1-5')).toMatchObject({ level: 2, due: 50 })
    expect(next.find((m) => m.id === 'g1-9')?.level).toBeUndefined()
    expect(mergeMistakes(next, 'g2', [mistake({ id: 'g2-1', gameId: 'g2' })]).find((m) => m.id === 'g2-1')?.level).toBe(1)
  })
})

describe('sessione', () => {
  const allowed = (n: number) => mistake({ id: `a${n}`, gameId: `g${n}`, role: 'allowed', themes: ['fork'], best: 'g1f1', line: ['g1f1'] })
  const mistakes = [mistake(), ...[1, 2, 3, 4].map(allowed)]
  const scanned = Object.fromEntries([1, 2, 3, 4].map((n) => [`g${n}`, { at: n, version: 1 }]))
  const weak = weaknesses(mistakes, scanned)
  const plan = { mistakes, weak, puzzles, progress: newProgress(600), random: () => 0.3 }

  it('i punti deboli partono dal più frequente', () => {
    expect(weak[0]).toMatchObject({ group: 'fork', allowed: 4, missed: 0 })
    expect(weak[1]).toMatchObject({ group: 'backRankMate', missed: 1 })
  })
  it('mescola correzioni, punizioni e situazioni simili senza ripetizioni', () => {
    const s = buildSession(plan)
    expect(s).toHaveLength(SESSION)
    expect(new Set(s.map((e) => e.kind))).toEqual(new Set(['correct', 'punish', 'similar']))
    expect(new Set(s.map((e) => e.id)).size).toBe(SESSION)
    for (const e of s.filter((x) => x.kind === 'similar')) expect(e.puzzle.themes).toContain(e.group)
  })
  it('un solo punto debole resta su quel tema', () => {
    expect(buildSession({ ...plan, only: 'fork' }).every((e) => e.group === 'fork')).toBe(true)
  })
  it('gli errori già a posto non tornano prima del tempo', () => {
    const s = buildSession({ ...plan, mistakes: mistakes.map((m) => ({ ...m, level: 1, due: 1e15 })) })
    expect(s.some((e) => e.kind === 'correct')).toBe(false)
    expect(s).toHaveLength(SESSION)
  })
  it('se la classifica manca bastano gli errori noti', () => {
    const s = buildSession({ ...plan, weak: [] })
    expect(s).toHaveLength(SESSION)
    expect(s.some((e) => e.kind === 'similar')).toBe(true)
  })
  it('senza errori né punti deboli non inventa esercizi', () => expect(buildSession({ ...plan, mistakes: [], weak: [] })).toEqual([]))
  it('gli errori delle prime versioni, senza diagnosi, aspettano il nuovo esame', () => {
    expect(buildSession({ ...plan, weak: [], mistakes: [mistake({ role: undefined, themes: undefined })] })).toEqual([])
  })
  it('punire parte dalla posizione dopo l’errore', () => {
    const e = punishment(allowed(1))!
    expect(playLine(e.puzzle.fen, [e.puzzle.last, ...e.puzzle.solution])).toHaveLength(2)
    expect(punishment(mistake())).toBeNull()
  })
  it('l’andamento confronta le ultime dieci partite con le precedenti', () => {
    const many = Array.from({ length: 20 }, (_, i) => i)
    const w = weaknesses(many.slice(0, 10).map((n) => mistake({ id: `m${n}`, gameId: `p${n}` })), Object.fromEntries(many.map((n) => [`p${n}`, { at: n, version: 1 }])))
    expect(w[0].trend).toEqual({ before: 10, now: 0 })
    expect(groupOf(mistake({ themes: ['mateIn2'] }))).toBe('matto')
  })
})
