export type Color = 'white' | 'black'
export type Outcome = 'win' | 'loss' | 'draw'

export interface Player {
  name: string
  rating: number
}

export interface Game {
  id: string
  url: string
  white: Player
  black: Player
  userColor: Color
  outcome: Outcome
  timeClass: string
  /** Secondi dal 1970, come li fornisce chess.com. */
  endTime: number
  opening: string
  pgn: string
  /** Posizione finale, per le miniature. */
  fen?: string
  /** Precisione ufficiale: c'è solo se la partita è stata revisionata su chess.com. */
  accuracy?: Record<Color, number>
}

interface RawPlayer {
  username: string
  rating: number
  result: string
}

export interface RawGame {
  url: string
  pgn?: string
  fen?: string
  end_time: number
  time_class: string
  rules: string
  white: RawPlayer
  black: RawPlayer
  accuracies?: Record<Color, number>
}

/** Errore con un messaggio già adatto a essere mostrato. */
export class ChessComError extends Error {}

const API = 'https://api.chess.com/pub/player/'
const DRAWS = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'])

export function normaliseUsername(input: string): string {
  return input.trim().replace(/^@/, '').toLowerCase()
}

function openingName(pgn: string): string {
  const slug = /\[ECOUrl "[^"]*\/openings\/([^"]+)"\]/.exec(pgn)?.[1]
  if (!slug) return ''
  // Toglie la lista di mosse in coda: "Italian-Game-3...Bc5" diventa "Italian Game".
  return slug.replace(/-?\d+\..*$/, '').replaceAll('-', ' ').trim()
}

/** Restituisce null per le varianti e per le partite senza mosse. */
export function parseGame(raw: RawGame, user: string): Game | null {
  if (raw.rules !== 'chess' || !raw.pgn || !/(^|\s)1\.\s*\S*[a-hO]/.test(raw.pgn.replace(/\[[^\]]*\]/g, ''))) return null
  const userColor: Color = raw.white.username.toLowerCase() === normaliseUsername(user) ? 'white' : 'black'
  const result = raw[userColor].result
  return {
    id: raw.url.split('/').slice(-2).join('-'),
    url: raw.url,
    white: { name: raw.white.username, rating: raw.white.rating },
    black: { name: raw.black.username, rating: raw.black.rating },
    userColor,
    outcome: result === 'win' ? 'win' : DRAWS.has(result) ? 'draw' : 'loss',
    timeClass: raw.time_class,
    endTime: raw.end_time,
    opening: openingName(raw.pgn),
    pgn: raw.pgn,
    fen: raw.fen,
    accuracy: raw.accuracies,
  }
}

async function getJson(url: string): Promise<any> {
  let res: Response
  try {
    res = await fetch(url)
  } catch {
    throw new ChessComError('chess.com non risponde. Controlla la connessione e riprova.')
  }
  if (res.status === 404) throw new ChessComError('Questo nome utente non esiste su chess.com. Controlla come è scritto.')
  if (res.status === 429) throw new ChessComError('Troppe richieste a chess.com. Aspetta un minuto e riprova.')
  if (!res.ok) throw new ChessComError(`chess.com ha risposto con un errore (${res.status}). Riprova tra poco.`)
  return res.json()
}

export interface ChessComPlayer {
  username: string
  avatar?: string
  rating?: number
}

export async function fetchPlayer(user: string): Promise<ChessComPlayer> {
  const url = API + encodeURIComponent(normaliseUsername(user))
  const [player, stats] = await Promise.all([getJson(url), getJson(`${url}/stats`).catch(() => ({}))])
  const ratings = ['chess_rapid', 'chess_blitz', 'chess_bullet', 'chess_daily'].map((k) => stats[k]?.last?.rating)
  return { username: String(player.url ?? '').split('/').pop() || player.username, avatar: player.avatar, rating: ratings.find(Boolean) }
}

/** Indirizzi degli archivi mensili, dal più recente. */
export async function fetchArchives(user: string): Promise<string[]> {
  const data = await getJson(`${API}${encodeURIComponent(normaliseUsername(user))}/games/archives`)
  return [...data.archives].reverse()
}

/** Partite di un mese, dalla più recente. */
export async function fetchMonth(url: string, user: string): Promise<Game[]> {
  const data = await getJson(url)
  return (data.games as RawGame[])
    .map((g) => parseGame(g, user))
    .filter((g): g is Game => g !== null)
    .sort((a, b) => b.endTime - a.endTime)
}

/** Precisione ufficiale di una partita, cercata di nuovo: la revisione su chess.com può essere arrivata dopo. */
export async function fetchAccuracy(game: Game, user: string): Promise<Game['accuracy']> {
  const end = new Date(game.endTime * 1000)
  const month = `${end.getUTCFullYear()}/${String(end.getUTCMonth() + 1).padStart(2, '0')}`
  const games = await fetchMonth(`${API}${encodeURIComponent(normaliseUsername(user))}/games/${month}`, user)
  return games.find((g) => g.id === game.id)?.accuracy
}
