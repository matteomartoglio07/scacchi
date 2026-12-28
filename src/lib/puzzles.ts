export interface Puzzle {
  id: string
  /** Posizione prima dell'ultima mossa avversaria. */
  fen: string
  last: string
  solution: string[]
  rating: number
  themes: string[]
}

export interface Progress {
  rating: number
  /** Esito del primo tentativo per ogni esercizio affrontato. */
  done: Record<string, boolean>
  streak: number
  best: number
  /** Esercizi risolti per giorno, chiave AAAA-MM-GG. */
  days: Record<string, number>
}

export interface Theme { id: string; name: string; about: string }

export const THEMES: Theme[] = [
  { id: 'hangingPiece', name: 'Pezzo indifeso', about: 'Un pezzo avversario non è protetto: catturalo.' },
  { id: 'mateIn1', name: 'Matto in 1', about: 'Trova la mossa che dà subito scacco matto.' },
  { id: 'mateIn2', name: 'Matto in 2', about: 'Due mosse per dare matto, qualunque sia la risposta.' },
  { id: 'mateIn3', name: 'Matto in 3', about: 'Una sequenza forzata di tre mosse.' },
  { id: 'fork', name: 'Forchetta', about: 'Un solo pezzo ne attacca due insieme.' },
  { id: 'pin', name: 'Inchiodatura', about: 'Un pezzo non può muoversi senza scoprirne uno più importante.' },
  { id: 'skewer', name: 'Infilata', about: 'Attacca il pezzo più importante: quando si sposta, prendi quello dietro.' },
  { id: 'discoveredAttack', name: 'Attacco di scoperta', about: 'Muovi un pezzo e scopri l’attacco di quello che sta dietro.' },
  { id: 'backRankMate', name: 'Matto del corridoio', about: 'Il re è chiuso dai suoi pedoni sull’ultima traversa.' },
  { id: 'deflection', name: 'Deviazione', about: 'Costringi un difensore ad abbandonare il suo compito.' },
  { id: 'attraction', name: 'Adescamento', about: 'Attira un pezzo su una casa dove potrai colpirlo.' },
  { id: 'sacrifice', name: 'Sacrificio', about: 'Cedi materiale per ottenere qualcosa di più grande.' },
  { id: 'promotion', name: 'Promozione', about: 'Porta un pedone fino in fondo.' },
  { id: 'trappedPiece', name: 'Pezzo intrappolato', about: 'Un pezzo avversario non ha più case sicure: attaccalo.' },
  { id: 'defensiveMove', name: 'Difesa', about: 'Trova la mossa che para la minaccia.' },
  { id: 'endgame', name: 'Finali', about: 'Pochi pezzi sulla scacchiera: conta la precisione.' },
]

export const newProgress = (rating: number): Progress => ({ rating, done: {}, streak: 0, best: 0, days: {} })
export const dayKey = (d = new Date()) => d.toLocaleDateString('sv')

type Row = [string, string, string, string, number, string]
let cache: Promise<Puzzle[]> | undefined
export function loadPuzzles(): Promise<Puzzle[]> {
  cache ??= fetch(new URL('data/puzzles.json', document.baseURI))
    .then((r) => r.json())
    .then((rows: Row[]) => rows.map(([id, fen, last, solution, rating, themes]) => ({
      id, fen, last, solution: solution.split(' '), rating, themes: themes.split(' '),
    })))
  cache.catch(() => { cache = undefined })
  return cache
}

/** Sceglie a caso tra i 10 esercizi nuovi più vicini al livello; finiti quelli, ripropone i falliti e poi tutti. */
export function pickPuzzle(all: Puzzle[], theme: string, progress: Progress, random = Math.random): Puzzle | undefined {
  const pool = theme === 'mix' ? all : all.filter((p) => p.themes.includes(theme))
  const fresh = pool.filter((p) => !(p.id in progress.done))
  const failed = pool.filter((p) => progress.done[p.id] === false)
  const from = fresh.length ? fresh : failed.length ? failed : pool
  const near = [...from].sort((a, b) => Math.abs(a.rating - progress.rating) - Math.abs(b.rating - progress.rating)).slice(0, 10)
  return near[Math.floor(random() * near.length)]
}

/** Conta nella giornata un esercizio che non ha un punteggio, come una posizione delle proprie partite. */
export const countDay = (progress: Progress, day = dayKey()): Progress => ({ ...progress, days: { ...progress.days, [day]: (progress.days[day] ?? 0) + 1 } })

/** Aggiorna il punteggio con la formula Elo. Un esercizio ripetuto non lo modifica. */
export function recordResult(progress: Progress, puzzle: { id: string; rating: number }, won: boolean, day = dayKey()): Progress {
  const repeated = puzzle.id in progress.done
  const expected = 1 / (1 + 10 ** ((puzzle.rating - progress.rating) / 400))
  const streak = won ? progress.streak + 1 : 0
  return {
    rating: repeated ? progress.rating : Math.max(400, Math.round(progress.rating + 28 * ((won ? 1 : 0) - expected))),
    done: { ...progress.done, [puzzle.id]: won || (repeated && progress.done[puzzle.id]) },
    streak,
    best: Math.max(progress.best, streak),
    days: won ? { ...progress.days, [day]: (progress.days[day] ?? 0) + 1 } : progress.days,
  }
}
