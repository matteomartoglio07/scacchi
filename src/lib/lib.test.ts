import { Chess } from 'chess.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyseGame, judge } from './analyse'
import { fetchArchives, normaliseUsername, parseGame, type RawGame } from './chesscom'
import { materialSwing, playLine, reason, sacrificed, sanIt } from './comment'
import { parseInfo, type Evaluation, type Evaluator } from './engine'
import { classify, formatScore, gameAccuracy, winPercent } from './judge'
import { fullName, mergeNews, newsFromPgn, surname } from './news'
import { openingIt, positionKey } from './openings'
import { commentOn } from './review'
import { newProgress, pickPuzzle, recordResult, type Puzzle } from './puzzles'

const raw = (over: Partial<RawGame> = {}): RawGame => ({
  url: 'https://www.chess.com/game/live/123',
  pgn: '[Event "Live Chess"]\n[ECOUrl "https://www.chess.com/openings/Italian-Game-3...Bc5"]\n\n1. e4 {[%clk 0:03:00]} 1... e5 1-0',
  end_time: 1,
  time_class: 'blitz',
  rules: 'chess',
  white: { username: 'Mario', rating: 900, result: 'win' },
  black: { username: 'Anna', rating: 910, result: 'resigned' },
  ...over,
})

/** Motore finto: valutazioni scelte per posizione, altrimenti parità. */
const fake = (table: Record<string, Evaluation> = {}): Evaluator & { seen: string[] } => {
  const seen: string[] = []
  return {
    seen,
    async evaluate(fen) {
      seen.push(fen)
      const first = new Chess(fen).moves({ verbose: true })[0]
      return table[fen.split(' ').slice(0, 2).join(' ')] ?? { score: { cp: 0 }, pv: [first.lan] }
    },
  }
}
const key = (...sans: string[]) => {
  const c = new Chess()
  sans.forEach((s) => c.move(s))
  return c.fen().split(' ').slice(0, 2).join(' ')
}

afterEach(() => vi.unstubAllGlobals())

describe('chess.com', () => {
  it('riconosce colore, esito e apertura', () => {
    const g = parseGame(raw(), ' ANNA ')!
    expect(g).toMatchObject({ id: 'live-123', userColor: 'black', outcome: 'loss', opening: 'Italian Game' })
    expect(parseGame(raw(), 'mario')!.outcome).toBe('win')
  })
  it('riconosce le patte', () => {
    const p = { username: 'Mario', rating: 1, result: 'repetition' }
    expect(parseGame(raw({ white: p }), 'mario')!.outcome).toBe('draw')
  })
  it('conserva la precisione ufficiale', () => {
    expect(parseGame(raw({ accuracies: { white: 77.23, black: 83.32 } }), 'anna')!.accuracy).toEqual({ white: 77.23, black: 83.32 })
    expect(parseGame(raw(), 'anna')!.accuracy).toBeUndefined()
  })
  it('scarta varianti e partite senza mosse', () => {
    expect(parseGame(raw({ rules: 'chess960' }), 'mario')).toBeNull()
    expect(parseGame(raw({ pgn: '[Event "Live Chess"]\n[Date "2026.12.01"]\n\n0-1' }), 'mario')).toBeNull()
    expect(parseGame(raw({ pgn: undefined }), 'mario')).toBeNull()
  })
  it('pulisce il nome utente e spiega gli errori', async () => {
    expect(normaliseUsername(' @Mario ')).toBe('mario')
    const f = vi.fn(async () => new Response('{}', { status: 404 }))
    vi.stubGlobal('fetch', f)
    await expect(fetchArchives(' Mario ')).rejects.toThrow('non esiste')
    expect(f).toHaveBeenCalledWith('https://api.chess.com/pub/player/mario/games/archives')
  })
})

describe('giudizio', () => {
  it('calcola la probabilità di vittoria per entrambi i colori', () => {
    expect(winPercent({ cp: 0 }, 'white')).toBe(50)
    expect(winPercent({ cp: 300 }, 'white') + winPercent({ cp: 300 }, 'black')).toBeCloseTo(100)
    expect(winPercent({ mate: -2 }, 'black')).toBe(100)
  })
  it('classifica in base ai punti persi', () => {
    expect([0, 4, 8, 15, 40].map(classify)).toEqual(['excellent', 'good', 'inaccuracy', 'mistake', 'blunder'])
  })
  it('precisione', () => {
    expect(gameAccuracy([])).toBeNull()
    expect(gameAccuracy([0, 0])!).toBeGreaterThan(99)
    expect(gameAccuracy([0, 60])!).toBeLessThan(50)
  })
  it('la stima è una retta tarata sui valori di chess.com', () => {
    expect(gameAccuracy([0, 0, 0, 10])!).toBeCloseTo(82.3, 0)
  })
  it('scrive i punteggi', () => {
    expect([{ cp: 130 }, { cp: -50 }, { cp: 2 }, { mate: -3 }].map(formatScore)).toEqual(['+1,3', '−0,5', '0,0', '−M3'])
  })
})

describe('motore', () => {
  it('legge le righe info e ignora i limiti', () => {
    expect(parseInfo('info depth 9 multipv 1 score cp -31 nodes 5 pv e7e5 g1f3')).toEqual({ rank: 1, score: { cp: -31 }, pv: ['e7e5', 'g1f3'] })
    expect(parseInfo('info depth 9 score mate 2 pv d1h5')).toEqual({ rank: 1, score: { mate: 2 }, pv: ['d1h5'] })
    expect(parseInfo('info depth 9 score cp 5 lowerbound pv e2e4')).toBeNull()
  })
})

describe('commenti', () => {
  it('notazione italiana', () => {
    expect([sanIt('Nxf3+'), sanIt('O-O'), sanIt('e8=Q'), sanIt('Rab1')]).toEqual(['Cxf3+', 'O-O', 'e8=D', 'Tab1'])
  })
  it('conta il materiale a scambio concluso', () => {
    const c = new Chess()
    ;['e4', 'd5'].forEach((m) => c.move(m))
    expect(materialSwing(c.fen(), ['e4d5', 'd8d5'], 'w')).toBe(0)
  })
  it('riconosce una forchetta', () => {
    const c = new Chess('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1')
    expect(reason(c.move('Nc7+'))).toBe('attacca insieme il re e la torre')
  })
})

describe('cambi e riprese', () => {
  it('distingue cambio e ripresa da una cattura', () => {
    const c = new Chess()
    ;['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4'].forEach((m) => c.move(m))
    const take = c.history({ verbose: true }).at(-1)!
    expect(reason(c.move('Nxd4'), take)).toBe('riprende il pedone')
    expect(reason(c.move('Nxd4'))).toBe('cambia i cavalli')
  })
})

describe('analisi', () => {
  it('matto del barbiere: matto finale non inviato al motore, errore spiegato', async () => {
    const sans = ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#']
    const engine = fake({
      [key(...sans.slice(0, 5))]: { score: { cp: 20 }, pv: ['g7g6'] },
      [key(...sans.slice(0, 6))]: { score: { mate: 1 }, pv: ['h5f7'] },
    })
    const a = await analyseGame('1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0', engine)
    expect(engine.seen).toHaveLength(7)
    expect(a.plies[5]).toMatchObject({ verdict: 'blunder', bestLine: ['g7g6'] })
    expect(commentOn(a, 5).text).toContain('Permette Dxf7, scacco matto.')
    expect(a.plies[6]).toMatchObject({ verdict: 'best' })
    expect(a.accuracy.white!).toBeGreaterThan(a.accuracy.black!)
  })
  it('spiega la perdita di un pezzo', async () => {
    const engine = fake({
      [key('e4', 'e5')]: { score: { cp: 30 }, pv: ['g1f3'] },
      [key('e4', 'e5', 'Qg4')]: { score: { cp: 0 }, pv: ['g8f6'] },
      [key('e4', 'e5', 'Qg4', 'd6')]: { score: { cp: 0 }, pv: ['g4g3'] },
      [key('e4', 'e5', 'Qg4', 'd6', 'Nc3')]: { score: { cp: -800 }, pv: ['c8g4', 'f1e2', 'g4e2', 'g1e2'] },
    })
    const a = await analyseGame('1. e4 e5 2. Qg4 d6 3. Nc3 Bxg4 0-1', engine)
    expect(a.plies[4].verdict).toBe('blunder')
    expect(commentOn(a, 4).text).toContain('La donna in g4 era già sotto attacco e la mossa non la salva: Axg4 la cattura.')
    expect(commentOn(a, 4).show).toBe('Mostra il pezzo perso')
    expect(commentOn(a, 4).lesson).toContain('sta attaccando')
    expect(commentOn(a, 4).text).toContain('da equilibrata a persa')
  })
  it('gestisce promozioni e mosse obbligate', async () => {
    const a = await analyseGame('[SetUp "1"]\n[FEN "7k/P7/8/8/8/8/8/K7 w - - 0 1"]\n\n1. a8=Q+ Kg7 *', fake())
    expect(a.plies[0]).toMatchObject({ uci: 'a7a8q', san: 'a8=D+' })
    const b = await analyseGame('[SetUp "1"]\n[FEN "k7/8/8/8/8/8/1r6/K7 w - - 0 1"]\n\n1. Kxb2 *', fake())
    expect(b.plies[0].verdict).toBe('forced')
  })
})

describe('categorie speciali', () => {
  const play = (...sans: string[]) => {
    const c = new Chess()
    return sans.map((m) => c.move(m)).at(-1)!
  }
  const base = { isBest: false, loss: 0, gift: 0, winBefore: 55, winAfter: 55 }
  const legal = play('e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6', 'Nxe5') // matto di Légal: la donna resta in presa

  it('geniale: sacrificio vero, non se si era già vinti', () => {
    expect(sacrificed(legal)).toBe('q')
    expect(judge({ ...base, move: legal, isBest: true })).toBe('brilliant')
    expect(judge({ ...base, move: legal, isBest: true, winBefore: 97, winAfter: 97 })).toBe('best')
    expect(sacrificed(play('e4', 'e5', 'Nf3'))).toBeNull()
  })
  it('grande: unica mossa buona, ma non una semplice ripresa', () => {
    const move = play('e4', 'e5', 'Nf3')
    expect(judge({ ...base, move, isBest: true, winSecond: 30 })).toBe('great')
    expect(judge({ ...base, move, isBest: true, winSecond: 50 })).toBe('best')
    const c = new Chess()
    ;['e4', 'd5', 'exd5'].forEach((m) => c.move(m))
    const previous = c.history({ verbose: true }).at(-1)!
    expect(judge({ ...base, move: c.move('Qxd5'), previous, isBest: true, winSecond: 20 })).toBe('best')
  })
  it('occasione persa: solo subito dopo un errore avversario', () => {
    const move = play('e4', 'e5', 'Nf3')
    expect(judge({ ...base, move, loss: 25, gift: 30, winBefore: 80, winAfter: 55 })).toBe('miss')
    expect(judge({ ...base, move, loss: 25, gift: 0, winBefore: 80, winAfter: 55 })).toBe('mistake')
    expect(judge({ ...base, move, loss: 25, gift: 0, winBefore: 60, winAfter: 35 })).toBe('blunder')
    expect(judge({ ...base, move, loss: 60, gift: 30, winBefore: 80, winAfter: 20 })).toBe('blunder')
  })
  it('riconosce la teoria e traduce i nomi', async () => {
    const book = { [positionKey(play('e4').after)]: "King's Pawn Game", [positionKey(play('e4', 'c5').after)]: 'Sicilian Defense' }
    const a = await analyseGame('1. e4 c5 2. h4 *', fake(), undefined, book)
    expect(a.plies.map((p) => p.verdict === 'book')).toEqual([true, true, false])
    expect(a.opening).toBe('Difesa Siciliana')
    expect(openingIt('Sicilian Defense: Najdorf Variation, English Attack')).toBe('Difesa Siciliana, variante Najdorf')
  })
})

describe('tattiche', () => {
  const p = (id: string, rating: number, themes = ['fork']): Puzzle => ({ id, rating, themes, fen: '', last: '', solution: [] })
  it('sceglie esercizi nuovi vicini al livello', () => {
    const all = [p('a', 500), p('b', 1000), p('c', 2000), p('d', 1000, ['pin'])]
    const progress = { ...newProgress(1000), done: { b: true } }
    expect(pickPuzzle(all, 'fork', progress, () => 0)!.id).toBe('a')
    expect(pickPuzzle(all, 'pin', progress, () => 0)!.id).toBe('d')
    expect(pickPuzzle(all, 'fork', { ...progress, done: { a: true, b: false, c: true } }, () => 0)!.id).toBe('b')
    expect(pickPuzzle([], 'mix', progress)).toBeUndefined()
  })
  it('aggiorna punteggio e serie una sola volta per esercizio', () => {
    const one = recordResult(newProgress(1000), p('a', 1000), true, '2026-12-27')
    expect(one).toMatchObject({ rating: 1014, streak: 1, best: 1, days: { '2026-12-27': 1 } })
    expect(recordResult(one, p('a', 1000), true, '2026-12-27').rating).toBe(1014)
    expect(recordResult(one, p('b', 1000), false)).toMatchObject({ rating: 999, streak: 0, best: 1 })
  })
})

describe('attualità', () => {
  const meta = { event: 'Torneo', round: 'Turno 1', place: '', date: 5 }
  const pgn = (result: string, wr: number, br: number, evals: number[], extra = '') =>
    `[Event "T"]\n[White "Carlsen, Magnus"]\n[Black "Praggnanandhaa R"]\n[Result "${result}"]\n[WhiteElo "${wr}"]\n[BlackElo "${br}"]\n${extra}[GameURL "https://lichess.org/x/abc"]\n\n` +
    Array.from({ length: 60 }, (_, i) => `{ [%eval ${evals[i % evals.length]}] [%clk 0:01:00] }`).join(' ')
  it('sistema i nomi', () => {
    expect([fullName('Carlsen, Magnus'), surname('Carlsen, Magnus'), surname('Praggnanandhaa R'), surname('Ding Liren')])
      .toEqual(['Magnus Carlsen', 'Carlsen', 'Praggnanandhaa', 'Ding Liren'])
  })
  it('scrive un titolo basato sui fatti', () => {
    expect(newsFromPgn(pgn('1-0', 2800, 2750, [0.2]), meta)!.title).toBe('Carlsen batte Praggnanandhaa')
    expect(newsFromPgn(pgn('0-1', 2850, 2700, [0.2]), meta)!.title).toBe('Praggnanandhaa batte Carlsen con 150 punti in meno')
    expect(newsFromPgn(pgn('1-0', 2800, 2750, [0.2, -6]), meta)!.title).toContain('ribalta')
    expect(newsFromPgn(pgn('1/2-1/2', 2800, 2750, [0.1]), meta)!.title).toContain('dividono il punto')
  })
  it('scarta varianti e partite in corso, evita doppioni', () => {
    expect(newsFromPgn(pgn('*', 2800, 2750, [0]), meta)).toBeNull()
    expect(newsFromPgn(pgn('1-0', 2800, 2750, [0], '[Variant "Chess960"]\n'), meta)).toBeNull()
    const g = newsFromPgn(pgn('1-0', 2800, 2750, [0]), meta)!
    expect(mergeNews([g], [{ ...g, title: 'nuovo' }])).toMatchObject([{ title: 'nuovo' }])
  })
})

describe('nomi delle aperture di chess.com', () => {
  it('traduce la famiglia anche senza i due punti', async () => {
    const { openingIt } = await import('./openings')
    expect(openingIt('Sicilian Defense Najdorf Variation')).toBe('Difesa Siciliana, variante Najdorf')
    expect(openingIt('Italian Game')).toBe('Partita Italiana')
    expect(openingIt("King's Gambit Accepted")).toBe('Gambetto di re accettato')
    expect(openingIt('')).toBe('')
  })
})

describe('partite dei tornei con più note di fila', () => {
  it('si leggono senza errori', async () => {
    const { withoutNotes } = await import('./analyse')
    const pgn = '[Event "Prova {1}"]\n[White "A"]\n\n1. e4?! { [%eval 0.1] } { Inaccuracy. d4 was best. } { [%clk 0:01:00] } 1... e5 { [%eval 0.2] } 2. Nf3 1-0\n'
    const chess = new Chess()
    chess.loadPgn(withoutNotes(pgn))
    expect(chess.history()).toEqual(['e4', 'e5', 'Nf3'])
    expect(chess.getHeaders().Event).toBe('Prova {1}')
  })
})

describe('riprovare una mossa', () => {
  const start = new Chess().fen()
  const engine = (cp: number) => ({ evaluate: async (fen: string) => ({ score: { cp: fen === start ? 20 : cp }, pv: [] }) }) as unknown as Evaluator
  it('accetta una mossa quasi buona quanto la migliore', async () => {
    const { goodEnough } = await import('./retry')
    expect(await goodEnough(engine(0), start, 'e2e4')).toBe(true)
    expect(await goodEnough(engine(-400), start, 'g2g4')).toBe(false)
    expect(await goodEnough(engine(0), start, 'e2e5')).toBe(false)
  })
  it('giudica dal punto di vista del Nero', async () => {
    const { goodEnough } = await import('./retry')
    const fen = playLine(start, ['e2e4'])[0].after
    expect(await goodEnough(engine(400), fen, 'g7g5', { cp: 20 })).toBe(false)
    expect(await goodEnough(engine(-50), fen, 'e7e5', { cp: 20 })).toBe(true)
  })
})

describe('aggiornamento dei tornei', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('salta i turni già scaricati e si ferma se Lichess limita le richieste', async () => {
    const { fetchNews } = await import('./news')
    const b = (id: string) => ({ tour: { id, name: `Torneo ${id}`, tier: 5 }, round: { id, name: 'Round 1', finished: true, url: '' } })
    const seen: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      seen.push(url)
      if (url.includes('top')) return { ok: true, json: async () => ({ active: ['a', 'b', 'c'].map(b) }) }
      return { ok: false, status: 429 }
    })
    await fetchNews([{ event: 'Torneo a', round: 'Turno 1' } as never], 0)
    expect(seen.slice(1).map((u) => u.split('/').pop())).toEqual(['b.pgn'])
  })
})

describe('analisi in parallelo', () => {
  it('dà lo stesso risultato di un motore solo e arriva in fondo', async () => {
    const pgn = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 *'
    let busy = 0
    let most = 0
    const slow: Evaluator = {
      size: 3,
      async evaluate(fen) {
        most = Math.max(most, ++busy)
        await new Promise((r) => setTimeout(r, fen.length % 7))
        busy--
        return fake().evaluate(fen)
      },
    }
    const steps: number[] = []
    const a = await analyseGame(pgn, slow, (done) => steps.push(done))
    expect(a).toEqual(await analyseGame(pgn, fake()))
    expect(most).toBe(3)
    expect(steps.at(-1)).toBe(9)
  })
})

it('traduce le aperture anche con i nomi di chess.com', () => {
  expect(openingIt('Kings Pawn Opening Kings Knight Variation')).toBe('Partita di re, variante di cavallo di re')
  expect(openingIt('Closed Sicilian Defense')).toBe('Difesa Siciliana chiusa')
  expect(openingIt('Undefined')).toBe('')
})
