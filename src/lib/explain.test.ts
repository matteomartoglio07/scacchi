import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import type { Analysis, Ply } from './analyse'
import { explain, ideas, tradeText, type CommentInput } from './comment'
import { exposed, mateThreat, phaseOf } from './patterns'
import { commentOn, overview, phaseAccuracy } from './review'

const play = (fen: string, san: string) => new Chess(fen).move(san)
const say = (fen: string, san: string, over: Partial<CommentInput>) =>
  explain({ move: play(fen, san), verdict: 'blunder', before: { cp: 0 }, after: { cp: -400 }, bestLine: [], replyLine: [], ...over })

describe('che cosa fa una mossa', () => {
  const cases: [string, string, string, string][] = [
    ['inchiodatura', 'r1bqkbnr/ppp2ppp/2np4/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 4', 'Bb5', 'inchioda il cavallo in c6'],
    ['scoperta', '4q1k1/8/8/8/4N3/8/8/4R1K1 w - - 0 1', 'Nc3', "scopre l'attacco della torre sulla donna"],
    ['infilata', 'q7/8/8/3k4/8/8/8/5BK1 w - - 0 1', 'Bg2+', "è un'infilata"],
    ['minaccia di matto', '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'Ra7', 'minaccia Ta8, scacco matto'],
    ['difesa', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', 'Nc6', 'difende il pedone in e5'],
    ['colonna aperta', 'r4rk1/pp3ppp/8/8/8/8/PP3PPP/R4RK1 w - - 0 20', 'Rad1', 'colonna aperta d'],
    ['pedone passato', '8/5k2/8/3P4/8/8/5K2/8 w - - 0 40', 'd6', 'mancano 2 passi'],
  ]
  it.each(cases)('%s', (_, fen, san, text) => { expect(ideas(play(fen, san)).join('; ')).toContain(text) })
  it('una mossa in presa non viene lodata come attacco', () => {
    expect(ideas(play('4k3/8/3p4/8/8/2N1r3/8/6K1 w - - 0 1', 'Ne4')).join()).not.toContain('attacca')
  })
})

describe('perché è un errore', () => {
  it('pezzo spostato dove può essere preso', () => {
    const c = say('4k3/8/3p4/8/8/5N2/8/4K3 w - - 0 1', 'Ne5', { replyLine: ['d6e5'] })
    expect(c.text).toContain('Porta il cavallo in e5, dove il pedone può catturarlo con dxe5')
    expect(c.show).toBe('Mostra il pezzo perso')
  })
  it('difensore tolto', () => {
    const c = say('3rk3/8/8/8/3B4/5N2/8/4K3 w - - 0 1', 'Ng5', { replyLine: ['d8d4'] })
    expect(c.text).toContain("Spostando il cavallo toglie la difesa all'alfiere in d4")
    expect(c.lesson).toContain('difendendo')
  })
  it('linea aperta', () => {
    expect(say('q3k3/8/8/3N4/8/8/6R1/4K3 w - - 0 1', 'Nc3', { replyLine: ['a8g2'] }).text).toContain('apre la linea alla donna')
  })
  it('cattura che non conviene', () => {
    expect(say('4k3/3p4/2p5/8/8/2N5/8/2R1K3 w - - 0 1', 'Nd5', { replyLine: ['c6d5'] }).text).toContain('può catturarlo')
    expect(say('4k3/3p4/2p5/8/3N4/8/8/4K3 w - - 0 1', 'Nxc6', { replyLine: ['d7c6'] }).text).toContain('La cattura non conviene')
  })
  it('doppio attacco che arriva una mossa dopo', () => {
    const c = say('r3k3/8/8/1n6/8/8/P7/R3K3 b - - 0 1', 'Nd4', { verdict: 'mistake', before: { cp: 0 }, after: { cp: 500 }, replyLine: ['a1c1'] })
    expect(c.text).not.toContain('undefined')
  })
  it('re che perde l’arrocco', () => {
    const c = say('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Ke2', { verdict: 'mistake', after: { cp: -150 }, bestLine: ['g1f3'], replyLine: ['g8f6'] })
    expect(c.text).toContain('Rinuncia al diritto di arroccare')
    expect(c.text).toContain('Meglio Cf3')
  })
})

describe('lettura della posizione', () => {
  it('conta gli scambi: un pezzo difeso bene non è in presa', () => {
    expect(exposed('4k3/8/3p4/4N3/3P4/8/8/4K3 w - - 0 1', 'w').map((p) => p.square)).toEqual(['e5'])
    expect(exposed('4k3/8/5n2/8/4P3/3P4/8/4K3 w - - 0 1', 'w')).toEqual([])
  })
  it('minaccia di matto e fasi', () => {
    expect(mateThreat('6k1/R4ppp/8/8/8/8/5PPP/6K1 b - - 0 1', 'w')?.san).toBe('Ra8#')
    expect(phaseOf(new Chess().fen())).toBe('opening')
    expect(phaseOf('8/5k2/8/3P4/8/8/5K2/8 w - - 0 40')).toBe('end')
  })
  it('descrive uno scambio con quello che si dà e quello che si prende', () => {
    expect(tradeText('3rk3/8/8/6B1/8/8/8/4K3 w - - 0 1', ['g5d8', 'e8d8'], 'w')).toBe('una torre per un alfiere')
  })
})

describe('racconto della partita', () => {
  const chess = new Chess()
  const sans = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O']
  const plies: Ply[] = sans.map((s, i) => {
    const m = chess.move(s)
    return { san: s, uci: m.lan, color: i % 2 ? 'black' : 'white', fenBefore: m.before, fen: m.after, score: { cp: i === 8 ? -700 : i > 8 ? 700 : 0 }, verdict: i === 8 || i === 9 ? 'blunder' : 'good', bestLine: [], replyLine: [] }
  })
  const a = { plies, startScore: { cp: 0 } } as unknown as Analysis
  it('trova la svolta e parla all’utente', () => {
    const o = overview(a, { mine: 'white', winner: 'white', times: plies.map(() => 1) })
    expect(o.turn).toBe(10)
    expect(o.lines.join(' ')).toContain('ribaltata')
  })
  it('dà un voto solo alle fasi abbastanza lunghe', () => {
    expect(phaseAccuracy(a).map((p) => p.phase)).toEqual(['opening'])
  })
  it('riconosce i nomi di apertura salvati dalle prime versioni', () => {
    const old = { ...a, plies: [{ ...plies[0], verdict: 'book' as const, comment: 'Mossa di teoria: Partita di re.' }] }
    expect(commentOn(old, 0).text).toBe('Mossa di teoria: Partita di re. Occupa il centro.')
  })
})
