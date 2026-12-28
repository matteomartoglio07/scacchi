import type { Color } from './chesscom'

/** Sotto questo numero di mosse a testa la precisione dice troppo poco. */
const MIN_MOVES = 8

/**
 * Precisione media di chi ha un certo punteggio su chess.com.
 * Curva ricavata da 352 partite pubbliche con la precisione ufficiale (704 prestazioni, da 100 a 3400 punti).
 */
export function expectedAccuracy(rating: number, timeClass: string): number {
  const pace = timeClass === 'bullet' ? -5.88 : timeClass === 'blitz' ? -2.17 : 0
  return 89.32 - 31.13 * Math.exp(-rating / 1400) + pace
}

export interface Performance {
  accuracy: number
  rating: number
  rival: number
  /** 1 vittoria, 0,5 patta, 0 sconfitta. */
  result: number
  timeClass: string
}

/**
 * Elo stimato per una sola partita. chess.com non pubblica la formula: dice solo che confronta le mosse con quelle
 * attese a quel livello e che in media si torna al proprio punteggio. I due pesi vengono da 9 esempi pubblicati da
 * giocatori (scarto medio circa 200 punti); la media torna al punteggio vero in tutte le fasce provate.
 */
export function gameRating({ accuracy, rating, rival, result, timeClass }: Performance): number {
  const level = (rating + rival) / 2
  const raw = level + 17.7 * (accuracy - expectedAccuracy(level, timeClass)) + 557 * (result - 0.5)
  return Math.min(3200, Math.max(100, Math.round(raw / 50) * 50))
}

interface Match {
  ratings: Record<Color, number>
  accuracy: Record<Color, number | null>
  moves: Record<Color, number>
  winner: Color | null
  timeClass: string
}

/** Stima per entrambi, oppure null se mancano i punteggi o la partita è troppo corta. */
export function gameRatings({ ratings, accuracy, moves, winner, timeClass }: Match): Record<Color, number> | null {
  const { white, black } = accuracy
  if (white === null || black === null || !(ratings.white > 0 && ratings.black > 0)) return null
  if (Math.min(moves.white, moves.black) < MIN_MOVES) return null
  const result = (c: Color) => (winner === null ? 0.5 : winner === c ? 1 : 0)
  return {
    white: gameRating({ accuracy: white, rating: ratings.white, rival: ratings.black, result: result('white'), timeClass }),
    black: gameRating({ accuracy: black, rating: ratings.black, rival: ratings.white, result: result('black'), timeClass }),
  }
}
