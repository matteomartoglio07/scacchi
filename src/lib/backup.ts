import { Chess, validateFen } from 'chess.js'
import { getMany, setMany } from 'idb-keyval'
import { saveProfile, type Profile } from './store'

/** Dati che non si possono recuperare altrove. Partite e analisi restano fuori: si riscaricano e si rifanno. */
const KEYS = ['profile', 'progress', 'mistakes', 'esaminate', 'allenamento', 'rigiocate', 'aperture', 'reviewed', 'read', 'dalvivo', 'dalvivo-aperta', 'ricerca-ferma'] as const
type Key = (typeof KEYS)[number]
type Data = Partial<Record<Key, unknown>> & { profile: Profile }

const APP = 'taccuino-scacchi'
const VERSION = 1
const MAX_BYTES = 20 * 1024 * 1024

export interface Backup { app: string; version: number; date: number; data: Data }

/** Errore con un messaggio già adatto a essere mostrato. */
export class BackupError extends Error {}

export async function createBackup(now = Date.now()): Promise<Backup> {
  const values = await getMany(KEYS as unknown as string[]).catch(() => { throw new BackupError('I dati salvati non si leggono. Chiudi e riapri l’app, poi riprova.') })
  const data = Object.fromEntries(KEYS.map((k, i) => [k, values[i]]).filter(([, v]) => v !== undefined)) as Data
  if (!data.profile) throw new BackupError('Non ci sono ancora dati da salvare.')
  return { app: APP, version: VERSION, date: now, data }
}

export const backupName = (b: Backup) => `${APP}-${new Date(b.date).toLocaleDateString('sv')}.json`

/* Controlli: un file rovinato o di un altro programma non deve mai sostituire i dati buoni. */
type Check = (v: any) => boolean
const text: Check = (v) => typeof v === 'string'
const number: Check = (v) => typeof v === 'number' && Number.isFinite(v)
const flag: Check = (v) => typeof v === 'boolean'
const maybe = (c: Check): Check => (v) => v === undefined || v === null || c(v)
const list = (c: Check): Check => (v) => Array.isArray(v) && v.every(c)
const record = (c: Check): Check => (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(c)
const shape = (s: Record<string, Check>): Check => (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(s).every(([k, c]) => c(v[k]))
const uci: Check = (v) => text(v) && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(v)
const oneOf = (...all: string[]): Check => (v) => all.includes(v)
const playable: Check = (moves) => {
  const chess = new Chess()
  try {
    for (const m of moves) chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
    return true
  } catch {
    return false
  }
}
const live = shape({
  id: text, date: number, mode: oneOf('training', 'match'), mine: maybe(oneOf('white', 'black')), rival: text,
  moves: (v) => list(uci)(v) && playable(v), result: oneOf('1-0', '0-1', '1/2-1/2', '*'),
})

const CHECKS: Record<Key, Check> = {
  profile: shape({ name: text, chesscom: maybe(text), avatar: maybe((v) => text(v) && v.startsWith('https://')), startRating: number }),
  progress: shape({ rating: number, done: record(flag), streak: number, best: number, days: record(number) }),
  mistakes: list(shape({
    id: text, gameId: text, date: maybe(number), fen: (v) => text(v) && validateFen(v).ok, last: maybe(uci), best: uci, played: text,
    uci: maybe(uci), versus: text, line: maybe(list(uci)), reply: maybe(list(uci)), role: maybe(oneOf('allowed', 'missed', 'quiet')),
    themes: maybe(list(text)), level: maybe(number), due: maybe(number), solved: maybe(flag),
  })),
  esaminate: record(shape({ at: number, version: number })),
  allenamento: record(list(flag)),
  rigiocate: record(shape({ won: flag, tries: number, at: number })),
  aperture: record(shape({ level: number, due: number })),
  reviewed: list(text),
  read: list(text),
  dalvivo: list(live),
  'dalvivo-aperta': maybe(live),
  'ricerca-ferma': flag,
}

export async function readBackup(file: Blob): Promise<Backup> {
  if (file.size > MAX_BYTES) throw new BackupError('Questo file è troppo grande per essere una copia di Taccuino.')
  let b: Backup
  try {
    b = JSON.parse(await file.text())
  } catch {
    throw new BackupError('Questo file non è una copia di Taccuino, oppure è rovinato.')
  }
  if (b?.app !== APP || !number(b.version) || !number(b.date) || !b.data) throw new BackupError('Questo file non è una copia di Taccuino.')
  if (b.version > VERSION) throw new BackupError('Questa copia viene da una versione più nuova. Chiudi e riapri l’app per aggiornarla, poi riprova.')
  if (!CHECKS.profile(b.data.profile) || KEYS.some((k) => b.data[k] !== undefined && !CHECKS[k](b.data[k]))) {
    throw new BackupError('La copia è rovinata: non ho cambiato niente. Prova con un altro file.')
  }
  return b
}

/** Sostituisce i dati con quelli della copia, tutti insieme: o riesce per intero o non cambia nulla. */
export async function restoreBackup(b: Backup) {
  try {
    await setMany(KEYS.map((k) => [k, b.data[k]]))
  } catch {
    throw new BackupError('Il telefono non ha salvato la copia: forse manca spazio. I dati di prima sono ancora qui.')
  }
  await saveProfile(b.data.profile)
}

export interface Contents { exercises: number; mistakes: number; live: number }
export function contents({ data }: Backup): Contents {
  const done = (data.progress as { done: Record<string, boolean> } | undefined)?.done ?? {}
  return {
    exercises: Object.values(done).filter(Boolean).length,
    mistakes: (data.mistakes as unknown[] | undefined)?.length ?? 0,
    live: (data.dalvivo as unknown[] | undefined)?.length ?? 0,
  }
}
