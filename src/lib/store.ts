import { clear, get, set, update } from 'idb-keyval'
import { ANALYSIS_VERSION, type Analysis } from './analyse'
import type { Color, Game } from './chesscom'
import type { NewsGame } from './news'
import { recordReplay, type Replays } from './replay'
import { remember, type Memory } from './repertoire'
import { newProgress, type Progress } from './puzzles'
import { mergeMistakes, mistakeFrom, type Mistake, type Scanned, type Training } from './training'

/** Se il browser blocca l'archivio locale, l'app funziona lo stesso ma non ricorda nulla. */
async function read<T>(key: string): Promise<T | undefined> {
  try {
    return await get<T>(key)
  } catch {
    return undefined
  }
}
async function write(key: string, value: unknown) {
  try {
    await set(key, value)
  } catch {
    /* spazio esaurito o archivio bloccato */
  }
}

export interface Profile {
  name: string
  /** Nome utente chess.com in minuscolo, se collegato. */
  chesscom?: string
  avatar?: string
  startRating: number
}

export interface Library {
  games: Game[]
  /** Archivi mensili non ancora scaricati, dal più recente. */
  pending: string[]
}

/** Il profilo sta in due archivi: se uno dei due viene perso o non risponde, l'accesso resta. */
export async function loadProfile(): Promise<Profile | undefined> {
  const saved = await read<Profile>('profile')
  if (saved) {
    secure(saved)
    return saved
  }
  try {
    const copy = JSON.parse(localStorage.getItem('profile') ?? 'null') as Profile | null
    if (copy) await write('profile', copy)
    return copy ?? undefined
  } catch {
    return undefined
  }
}
/** Copia di riserva, e richiesta al browser di non cancellare i dati quando manca spazio. */
function secure(p: Profile) {
  try {
    localStorage.setItem('profile', JSON.stringify(p))
  } catch {
    /* archivio bloccato */
  }
  navigator.storage?.persist?.().catch(() => false)
}
export async function saveProfile(p: Profile) {
  secure(p)
  await write('profile', p)
}
export async function eraseAll() {
  try {
    localStorage.removeItem('profile')
  } catch {
    /* archivio bloccato */
  }
  await clear().catch(() => {})
}

export const loadLibrary = (user: string) => read<Library>(`library:${user}`)
export const saveLibrary = (user: string, lib: Library) => write(`library:${user}`, lib)

export async function loadAnalysis(id: string): Promise<Analysis | undefined> {
  const a = await read<Analysis>(`analysis:${id}`)
  return a?.version === ANALYSIS_VERSION ? a : undefined
}
export async function saveAnalysis(id: string, a: Analysis) {
  await write(`analysis:${id}`, a)
}

export const loadReviewed = async () => (await read<string[]>('reviewed')) ?? []
export const loadMistakes = async () => (await read<Mistake[]>('mistakes')) ?? []

export function mistakesOf(game: Pick<Game, 'id' | 'white' | 'black'> & { endTime?: number }, a: Analysis, color: Color): Mistake[] {
  return a.plies.flatMap((p, i) => {
    const m = p.color === color && mistakeFrom(game, color, a.plies, i, a.startScore)
    return m ? [m] : []
  })
}

/** Aggiorna un valore salvato senza perdere le modifiche fatte nel frattempo. */
async function change<T>(key: string, how: (old: T | undefined) => T) {
  try {
    await update<T>(key, how)
  } catch {
    /* archivio bloccato */
  }
}

/** Aggiunge all'allenamento gli errori di una partita. Se ne esistono già, resta il punto a cui era il ripasso. */
export async function recordMistakes(gameId: string, endTime: number, found: Mistake[]) {
  await change<Mistake[]>('mistakes', (old = []) => mergeMistakes(old, gameId, found))
  await change<Scanned>('esaminate', (old = {}) => ({ ...old, [gameId]: { at: endTime, version: ANALYSIS_VERSION } }))
}
export async function recordReview(gameId: string, endTime: number, found: Mistake[]) {
  await change<string[]>('reviewed', (old = []) => (old.includes(gameId) ? old : [...old, gameId]))
  await recordMistakes(gameId, endTime, found)
}
export const loadScanned = async () => (await read<Scanned>('esaminate')) ?? {}
export const updateMistake = (id: string, how: (m: Mistake) => Mistake) =>
  change<Mistake[]>('mistakes', (old = []) => old.map((m) => (m.id === id ? how(m) : m)))

/** Esiti degli ultimi esercizi per ogni punto debole. */
export const loadTraining = async () => (await read<Training>('allenamento')) ?? {}
export const recordTraining = (group: string, won: boolean) =>
  change<Training>('allenamento', (old = {}) => ({ ...old, [group]: [...(old[group] ?? []), won].slice(-20) }))

/** Errori rigiocati contro il computer. */
export const loadReplays = async () => (await read<Replays>('rigiocate')) ?? {}
export const saveReplay = (id: string, won: boolean) => change<Replays>('rigiocate', (old = {}) => recordReplay(old, id, won))

/** Ripasso delle aperture, posizione per posizione. */
export const loadMemory = async () => (await read<Memory>('aperture')) ?? {}
/** Restituisce il ripasso aggiornato, anche se l'archivio è bloccato. */
export async function rememberSpot(now: Memory, fen: string, right: boolean): Promise<Memory> {
  await change<Memory>('aperture', (old = {}) => remember(old, fen, right))
  return remember(now, fen, right)
}

export const loadScanPaused = async () => (await read<boolean>('ricerca-ferma')) ?? false
export const saveScanPaused = (paused: boolean) => write('ricerca-ferma', paused)

export const loadProgress = async (start: number) => (await read<Progress>('progress')) ?? newProgress(start)
export const saveProgress = (p: Progress) => write('progress', p)

export const loadRead = async () => (await read<string[]>('read')) ?? []
export async function markRead(id: string) {
  const old = await loadRead()
  if (!old.includes(id)) await write('read', [...old, id])
}

export interface NewsStore { at: number; games: NewsGame[] }
export const loadNews = () => read<NewsStore>('tornei')
export const saveNews = (n: NewsStore) => write('tornei', n)

/** Partita ripresa con la telecamera. */
export interface LiveGame {
  id: string
  date: number
  mode: 'training' | 'match'
  /** Assente se l'utente ha giocato con entrambi i colori. */
  mine?: Color
  rival: string
  /** Mosse in notazione e2e4. */
  moves: string[]
  result: '1-0' | '0-1' | '1/2-1/2' | '*'
}
export const isLive = (id: string) => id.startsWith('dalvivo-')
export const loadLive = async () => (await read<LiveGame[]>('dalvivo')) ?? []
export async function saveLive(game: LiveGame) {
  await write('dalvivo', [game, ...(await loadLive()).filter((g) => g.id !== game.id)])
}
/** Partita in corso: si salva a ogni mossa per poterla riprendere. */
export const loadOpenLive = () => read<LiveGame | null>('dalvivo-aperta')
export const saveOpenLive = (game: LiveGame | null) => write('dalvivo-aperta', game)
