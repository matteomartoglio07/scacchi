import type { Color } from './chesscom'

/** Partita recente di un grande torneo, trovata tra le dirette di Lichess. */
export interface NewsGame {
  id: string
  title: string
  event: string
  round: string
  place: string
  /** Millisecondi. */
  date: number
  white: { name: string; rating: number }
  black: { name: string; rating: number }
  winner: Color | null
  url: string
  pgn: string
  interest: number
}

interface RoundInfo { id: string; name: string; finished?: boolean; finishedAt?: number; startsAt?: number; url: string }
interface Broadcast { tour: { id: string; name: string; tier?: number; info?: { location?: string } }; round: RoundInfo; group?: string; roundToLink?: RoundInfo }

const header = (pgn: string, key: string) => new RegExp(`\\[${key} "([^"]*)"\\]`).exec(pgn)?.[1] ?? ''

/** "Carlsen, Magnus" diventa "Magnus Carlsen". */
export function fullName(raw: string): string {
  const [last, first] = raw.split(',').map((s) => s.trim())
  return first ? `${first} ${last}` : last
}
/** Cognome per i titoli; senza virgola toglie solo le iniziali puntate o singole. */
export function surname(raw: string): string {
  if (raw.includes(',')) return raw.split(',')[0].trim()
  return raw.replace(/\s+[A-Z]\.?$/, '').trim()
}

const cpToWin = (e: string) => {
  if (e.startsWith('#')) return e.startsWith('#-') ? 0 : 100
  return 50 + 50 * (2 / (1 + Math.exp(-0.368208 * Number(e))) - 1)
}

export function newsFromPgn(pgn: string, meta: { event: string; round: string; place: string; date: number }): NewsGame | null {
  const variant = header(pgn, 'Variant')
  const result = header(pgn, 'Result')
  if ((variant && variant !== 'Standard') || !['1-0', '0-1', '1/2-1/2'].includes(result)) return null
  const white = header(pgn, 'White')
  const black = header(pgn, 'Black')
  const plies = (pgn.match(/\[%clk/g) ?? pgn.match(/\[%eval/g) ?? []).length
  if (!white || !black || white === '?' || plies < 16) return null

  const wr = Number(header(pgn, 'WhiteElo')) || 0
  const br = Number(header(pgn, 'BlackElo')) || 0
  const wins = [...pgn.matchAll(/\[%eval ([^\],]+)/g)].map((m) => cpToWin(m[1]))
  const winner: Color | null = result === '1-0' ? 'white' : result === '0-1' ? 'black' : null
  const [w, b] = [surname(white), surname(black)]
  const moves = Math.ceil(plies / 2)
  let title = `${w} e ${b} dividono il punto`
  let bonus = 0
  if (winner) {
    const [win, lose, gap] = winner === 'white' ? [w, b, br - wr] : [b, w, wr - br]
    const worst = Math.min(...wins.map((v) => (winner === 'white' ? v : 100 - v)), 100)
    if (worst < 20) [title, bonus] = [`${win} ribalta una partita quasi persa contro ${lose}`, 120]
    else if (wr && br && gap >= 80) [title, bonus] = [`${win} batte ${lose} con ${gap} punti in meno`, 100]
    else if (moves <= 26) [title, bonus] = [`${win} travolge ${lose} in ${moves} mosse`, 90]
    else [title, bonus] = [`${win} batte ${lose}`, 40]
  } else if (wins.length && (Math.max(...wins) > 88 || Math.min(...wins) < 12)) {
    const [safe, near] = Math.max(...wins) > 88 ? [b, w] : [w, b]
    ;[title, bonus] = [`${safe} si salva e strappa la patta a ${near}`, 60]
  }
  const url = header(pgn, 'GameURL')
  return {
    id: url.split('/').pop() || `${white}-${black}-${meta.date}`.replace(/\W+/g, '-'),
    title, ...meta,
    white: { name: fullName(white), rating: wr },
    black: { name: fullName(black), rating: br },
    winner, url, pgn, interest: (wr + br) / 10 + bonus,
  }
}

const api = async (path: string) => {
  const res = await fetch(`https://lichess.org/api/broadcast/${path}`)
  if (!res.ok) throw new Error(String(res.status))
  return res
}

/** Le partite più interessanti degli ultimi turni conclusi nei tornei più importanti. */
export async function fetchNews(known: NewsGame[] = [], pause = 1000): Promise<NewsGame[]> {
  const top = await (await api('top?page=1')).json()
  const all: Broadcast[] = [...(top.active ?? []), ...(top.past?.currentPageResults ?? [])]
  const seen = new Set<string>()
  const rounds = all.flatMap((b) => {
    const round = [b.roundToLink, b.round].find((r) => r?.finished)
    const event = (b.group ?? b.tour.name).split(' | ')[0]
    if (!round || (b.tour.tier ?? 0) < 4 || /TCEC|engine|Ladder/i.test(b.tour.name) || seen.has(event)) return []
    seen.add(event)
    return [{ b, round, event }]
  }).slice(0, 5)

  // Un turno finito non cambia: si chiedono solo quelli nuovi, uno alla volta, perché Lichess limita le richieste.
  const have = new Set(known.map((g) => `${g.event}|${g.round}`))
  const found: NewsGame[] = []
  for (const { b, round, event } of rounds) {
    const name = round.name.replace(/^Round/i, 'Turno')
    if (have.has(`${event}|${name}`)) continue
    await new Promise((r) => setTimeout(r, pause))
    try {
      const text = await (await api(`round/${round.id}.pgn`)).text()
      const meta = {
        event, round: name, place: b.tour.info?.location ?? '',
        date: round.finishedAt ?? round.startsAt ?? Date.now(),
      }
      found.push(...text.split(/\n\n(?=\[Event )/).map((g) => newsFromPgn(g, meta)).filter((g): g is NewsGame => !!g)
        .sort((x, y) => y.interest - x.interest).slice(0, 4))
    } catch (err) {
      if (err instanceof Error && err.message === '429') break // il resto arriva al prossimo aggiornamento
    }
  }
  return found
}

/** Aggiunge le novità all'archivio, dalla più recente, senza doppioni. */
export function mergeNews(old: NewsGame[], fresh: NewsGame[]): NewsGame[] {
  return [...new Map([...old, ...fresh].map((g) => [g.id, g])).values()]
    .sort((a, b) => b.date - a.date || b.interest - a.interest).slice(0, 80)
}

