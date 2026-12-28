import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js'
import type { Color } from './chesscom'
import { isError, isSerious, winPercent, type Score, type Verdict } from './judge'
import { alignment, discovery, exposed, foe, isPassed, mateThreat, officers, phaseOf, pieces, reach, VALUE, worth, type Target } from './patterns'

export { VALUE }
const PIECE: Record<PieceSymbol, string> = {
  p: 'un pedone', n: 'un cavallo', b: 'un alfiere', r: 'una torre', q: 'la donna', k: 'il re',
}
const THE: Record<PieceSymbol, string> = {
  p: 'il pedone', n: 'il cavallo', b: "l'alfiere", r: 'la torre', q: 'la donna', k: 'il re',
}
const OF: Record<PieceSymbol, string> = {
  p: 'del pedone', n: 'del cavallo', b: "dell'alfiere", r: 'della torre', q: 'della donna', k: 'del re',
}
const TO: Record<PieceSymbol, string> = {
  p: 'al pedone', n: 'al cavallo', b: "all'alfiere", r: 'alla torre', q: 'alla donna', k: 'al re',
}
const ON: Record<PieceSymbol, string> = {
  p: 'sul pedone', n: 'sul cavallo', b: "sull'alfiere", r: 'sulla torre', q: 'sulla donna', k: 'sul re',
}
const MANY: Record<PieceSymbol, string> = { p: 'i pedoni', n: 'i cavalli', b: 'gli alfieri', r: 'le torri', q: 'le donne', k: '' }
const she = (p: PieceSymbol) => p === 'r' || p === 'q'
const at = (t: Target) => `${THE[t.type]} in ${t.square}`
const LETTER: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' }

/** Notazione italiana: Nf3 diventa Cf3, Qxe5 diventa Dxe5. */
export const sanIt = (san: string) => san.replace(/[KQRBN]/g, (c) => LETTER[c])

export const uciMove = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })

/** Applica le mosse del motore e le restituisce in forma estesa; si ferma alla prima non valida. */
export function playLine(fen: string, line: string[]): Move[] {
  const chess = new Chess(fen)
  const moves: Move[] = []
  for (const uci of line) {
    try {
      moves.push(chess.move(uciMove(uci)))
    } catch {
      break
    }
  }
  return moves
}

function balance(fen: string, side: 'w' | 'b'): number {
  let total = 0
  for (const row of new Chess(fen).board()) {
    for (const p of row) if (p) total += p.color === side ? VALUE[p.type] : -VALUE[p.type]
  }
  return total
}

/** Quante mosse del seguito contare, senza fermarsi a metà di uno scambio. */
function settled(moves: Move[]): number {
  let end = 0
  while (end < moves.length && (end < 5 || moves[end].captured)) end++
  return end
}

/** Materiale guadagnato (o perso) da `side` lungo il seguito, senza fermarsi a metà di uno scambio. */
export function materialSwing(fen: string, line: string[], side: 'w' | 'b'): number {
  const moves = playLine(fen, line.slice(0, 12))
  const end = settled(moves)
  return end === 0 ? 0 : balance(moves[end - 1].after, side) - balance(fen, side)
}

const COUNT = ['', '', 'due', 'tre', 'quattro']
const PLURAL: Record<PieceSymbol, string> = { p: 'pedoni', n: 'cavalli', b: 'alfieri', r: 'torri', q: 'donne', k: '' }
function listPieces(list: PieceSymbol[]): string {
  const names = (['q', 'r', 'b', 'n', 'p'] as const).flatMap((t) => {
    const n = list.filter((x) => x === t).length
    return n === 0 ? [] : [n === 1 ? PIECE[t] : `${COUNT[n] ?? 'molti'} ${PLURAL[t]}`]
  })
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : names[0] ?? ''
}

/** Bilancio di uno scambio dal lato di chi ci guadagna: "un cavallo", "una torre per un alfiere". */
export function tradeText(fen: string, line: string[], winner: 'w' | 'b'): string {
  const moves = playLine(fen, line.slice(0, 12))
  const won: PieceSymbol[] = []
  const given: PieceSymbol[] = []
  for (const m of moves.slice(0, settled(moves))) if (m.captured) (m.color === winner ? won : given).push(m.captured)
  for (const p of [...given]) {
    const i = won.indexOf(p)
    if (i < 0) continue
    won.splice(i, 1)
    given.splice(given.indexOf(p), 1)
  }
  // Cavallo contro alfiere è un cambio alla pari.
  for (const [x, y] of [['n', 'b'], ['b', 'n']] as const) {
    while (won.includes(x) && given.includes(y)) { won.splice(won.indexOf(x), 1); given.splice(given.indexOf(y), 1) }
  }
  const text = listPieces(won)
  return text && given.length ? `${text} per ${listPieces(given)}` : text
}

/** Pezzi attaccati insieme dalla mossa, dal più prezioso. */
function forkHits(move: Move): Target[] {
  const chess = new Chess(move.after)
  const enemy = move.color === 'w' ? 'b' : 'w'
  if (chess.attackers(move.to, enemy).length > 0) return []
  const mine = VALUE[move.promotion ?? move.piece]
  const targets: Target[] = []
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color !== enemy || p.type === 'p') continue
      if (!chess.attackers(p.square, move.color).includes(move.to)) continue
      const undefended = chess.attackers(p.square, enemy).length === 0
      if (p.type === 'k' || VALUE[p.type] > mine || undefended) targets.push({ type: p.type, square: p.square })
    }
  }
  return targets.sort((x, y) => worth(y.type) - worth(x.type))
}
export const forkTargets = (move: Move) => forkHits(move).map((t) => t.type)

const HOME: Partial<Record<PieceSymbol, Square[]>> = {
  n: ['b1', 'g1', 'b8', 'g8'], b: ['c1', 'f1', 'c8', 'f8'],
}

function forkText(move: Move): string {
  const [a, b] = forkHits(move)
  if (!b) return ''
  return a.type === b.type ? `attacca insieme ${MANY[a.type]} in ${a.square} e ${b.square}` : `attacca insieme ${THE[a.type]} e ${THE[b.type]}`
}

/** Inchiodatura, infilata o attacco di scoperta creati dalla mossa. */
function lineText(move: Move): string {
  const found = discovery(move)
  if (found) return `scopre l'attacco ${OF[found.by.type]} ${ON[found.target.type]}`
  const row = alignment(move)
  if (!row) return ''
  return row.kind === 'pin'
    ? `inchioda ${at(row.front)}: se si sposta, resta scopert${she(row.back.type) ? 'a' : 'o'} ${THE[row.back.type]}`
    : `attacca ${THE[row.front.type]} e, dietro, ${THE[row.back.type]}: è un'infilata`
}

/** Pezzo offerto al sacrificio dalla mossa, se l'avversario può prenderlo con guadagno di materiale. */
export function sacrificed(move: Move): PieceSymbol | null {
  const chess = new Chess(move.after)
  const gained = move.captured ? VALUE[move.captured] : 0
  let best: PieceSymbol | null = null
  for (const take of chess.moves({ verbose: true })) {
    if (!take.captured || take.captured === 'p') continue
    const defended = chess.attackers(take.to, move.color).length > 0
    const loss = VALUE[take.captured] - (defended ? VALUE[take.piece] : 0) - gained
    if (loss >= 2 && (!best || VALUE[take.captured] > VALUE[best])) best = take.captured
  }
  return best
}

const HOME_RANK = { w: '1', b: '8' }
const forward = (side: 'w' | 'b', square: string) => (side === 'w' ? Number(square[1]) : 9 - Number(square[1]))
const centre = (s: string) => Math.max(Math.abs(s.charCodeAt(0) - 100.5), Math.abs(Number(s[1]) - 4.5))

/** Scopi di una mossa tranquilla: sviluppo, colonne, pedoni passati, re. */
function plans(move: Move, before: Chess, after: Chess): string[] {
  const { piece, color, from, to } = move
  const enemy = foe(color)
  const out: string[] = []
  const phase = phaseOf(move.before)
  const pawnsOn = (board: Chess, side: 'w' | 'b', file: string) => pieces(board, side).some((p) => p.type === 'p' && p.square[0] === file)

  if (piece === 'n' && forward(color, to) >= 5 && after.attackers(to, color).some((s) => after.get(s)!.type === 'p') &&
    !pieces(after, enemy).some((p) => p.type === 'p' && Math.abs(p.square.charCodeAt(0) - to.charCodeAt(0)) === 1 && forward(color, p.square) > forward(color, to))) {
    out.push('porta il cavallo in un avamposto: nessun pedone può cacciarlo')
  }
  if (HOME[piece]?.includes(from) && from[1] === HOME_RANK[color] && phase !== 'end') {
    if (piece === 'b' && /^[bg][27]$/.test(to)) out.push("sviluppa l'alfiere sulla grande diagonale")
    else out.push(`sviluppa ${THE[piece]}${piece === 'n' && /^[cf][36]$/.test(to) ? ' verso il centro' : ''}`)
  }
  if (piece === 'r' || piece === 'q') {
    if (piece === 'r' && forward(color, to) === 7) out.push('porta la torre in settima traversa, dove attacca i pedoni')
    else if (from[0] !== to[0] && piece === 'r') {
      if (!pawnsOn(after, color, to[0])) out.push(`porta la torre sulla colonna ${pawnsOn(after, enemy, to[0]) ? 'semiaperta' : 'aperta'} ${to[0]}`)
      else if (after.attackers(to, color).some((s) => after.get(s)!.type === 'r')) out.push('collega le torri')
    }
  }
  if (piece === 'p') {
    const steps = 8 - forward(color, to)
    if (isPassed(after, to, color) && phase !== 'opening') {
      out.push(isPassed(before, from, color) ? `spinge il pedone passato: ${steps === 1 ? 'manca un passo' : `mancano ${steps} passi`} alla promozione` : 'crea un pedone passato')
    }
    if (phase !== 'end' && /^[de][45]$/.test(to)) out.push('occupa il centro')
    const freed = pieces(after, color).find((p) => (p.type === 'b' || p.type === 'q') && reach(before, p.square, color) === 0 && reach(after, p.square, color) > 0)
    if (freed) out.push(`apre la strada ${TO[freed.type]}`)
    const king = pieces(after, color).find((p) => p.type === 'k')!.square
    if (phase !== 'opening' && king[1] === HOME_RANK[color] && Math.abs(king.charCodeAt(0) - to.charCodeAt(0)) <= 1 && forward(color, to) === 3 && /[abgh]/.test(to[0])) {
      out.push('dà una via di fuga al re, contro i matti in ultima traversa')
    }
    if (!out.length && phase === 'opening' && /^[cf][45]$/.test(to)) out.push('contende il centro')
    if (!out.length && phase !== 'end' && forward(color, to) >= 5) out.push('guadagna spazio')
  }
  if (piece === 'k' && phase === 'end' && centre(to) < centre(from)) out.push('attiva il re: nel finale è un pezzo forte')
  if (!out.length && piece !== 'p' && piece !== 'k') {
    const gain = reach(after, to, color) - reach(before, from, color)
    if (gain >= 3) out.push(`rende più attiv${she(piece) ? 'a' : 'o'} ${THE[piece]}: ora controlla ${reach(after, to, color)} case`)
  }
  return out
}

/** Che cosa fa la mossa: frasi con soggetto sottinteso, dalla più importante. Vuoto se non c'è un motivo evidente. */
export function ideas(move: Move, previous?: Move): string[] {
  if (move.san.endsWith('#')) return ['dà scacco matto']
  const { color, from, to, piece } = move
  const enemy = foe(color)
  const before = new Chess(move.before)
  const after = new Chess(move.after)
  const out: string[] = []
  const safe = after.attackers(to, enemy).length === 0
  const hangs = exposed(move.after, color)
  const own = hangs.find((h) => h.square === to)

  if (move.promotion) out.push(`promuove il pedone e ottiene ${PIECE[move.promotion]}`)
  if (move.captured) {
    if (previous?.captured && previous.to === to) out.push(`riprende ${THE[move.captured]}`)
    else if (safe) out.push(`cattura ${PIECE[move.captured]} senza essere ripres${she(piece) ? 'a' : 'o'}`)
    else if (move.captured !== 'p' && VALUE[move.captured] === VALUE[piece]) {
      out.push(move.captured === piece ? `cambia ${MANY[piece]}` : `cambia ${THE[piece]} con ${PIECE[move.captured]}`)
    } else if (VALUE[move.captured] === 5 && VALUE[piece] === 3) out.push(`vince la qualità: ${THE[piece]} per una torre`)
    else out.push(`cattura ${PIECE[move.captured]}`)
  }
  const fork = forkText(move)
  if (fork) out.push(fork)
  const line = own ? '' : lineText(move)
  if (line) out.push(line)

  const check = move.san.endsWith('+')
  const threat = check ? null : mateThreat(move.after, color)
  if (threat) out.push(`minaccia ${sanIt(threat.san).replace('#', '')}, scacco matto`)

  if (before.inCheck()) {
    // Sotto scacco conta prima di tutto come se ne esce.
    if (!move.captured) out.unshift(piece === 'k' ? 'toglie il re dallo scacco' : 'para lo scacco')
  } else {
    const danger = mateThreat(move.before, enemy)
    if (danger && !(check ? null : mateThreat(move.after, enemy))) out.push(`para la minaccia di matto con ${sanIt(danger.san).replace('#', '')}`)
    const was = exposed(move.before, color)
    const mine = was.find((p) => p.square === from && p.type !== 'p')
    if (mine && !own && !move.captured) out.push(`mette in salvo ${THE[piece]}, che era sotto attacco`)
    const kept = was.find((p) => p.square !== from && !hangs.some((h) => h.square === p.square) && after.attackers(p.square, color).includes(to))
    if (kept) out.push(`difende ${at(kept)}`)
  }
  if (!fork && !line && !own) {
    const old = exposed(move.before, enemy)
    const hit = exposed(move.after, enemy).find((t) => t.square !== to && after.attackers(t.square, color).includes(to) && !old.some((o) => o.square === t.square && o.gain >= t.gain))
    if (hit) out.push(`${check ? 'dà scacco e ' : ''}attacca ${at(hit)}`)
  }
  if (move.san.startsWith('O-O')) out.push('mette al sicuro il re e attiva la torre')
  if (!move.captured && !move.promotion) out.push(...plans(move, before, after))
  if (check && !out.some((x) => x.includes('scacco') || x.includes('il re'))) out.push('dà scacco')
  return out
}

/** Il motivo principale della mossa. */
export const reason = (move: Move, previous?: Move): string => ideas(move, previous)[0] ?? ''

function standing(win: number): string {
  if (win >= 85) return 'vinta'
  if (win >= 62) return 'migliore'
  if (win > 38) return 'equilibrata'
  if (win > 15) return 'peggiore'
  return 'persa'
}

export interface CommentInput {
  move: Move
  /** Mossa precedente dell'avversario, per riconoscere le riprese. */
  previous?: Move
  verdict: Verdict
  before: Score
  after: Score
  /** Seguito migliore dalla posizione prima della mossa. */
  bestLine: string[]
  /** Risposta migliore dell'avversario e seguito, dopo la mossa giocata. */
  replyLine: string[]
  /** Nome dell'apertura, per le mosse di teoria. */
  opening?: string
}

export interface Comment {
  text: string
  /** Regola pratica da ricordare, solo per gli errori con una causa riconoscibile. */
  lesson: string
  /** Che cosa mostra il seguito dell'errore, per esempio "Mostra la forchetta". */
  show?: string
}

const LESSON = {
  mated: "Prima di muovere, controlla tutti gli scacchi che l'avversario può dare.",
  mateMissed: 'Quando il re avversario è scoperto, prova ogni scacco prima di altre mosse.',
  hanging: 'Prima di lasciare la mossa, controlla quali tuoi pezzi restano senza difesa.',
  square: "Prima di spostare un pezzo, guarda chi può catturarlo nella casa d'arrivo.",
  ignored: "Dopo ogni mossa dell'avversario chiediti: che cosa sta attaccando?",
  guard: 'Prima di muovere un pezzo, chiediti se sta difendendo qualcosa.',
  opened: 'Quando sposti un pezzo si aprono linee: guarda chi passa da lì.',
  trade: 'Prima di catturare, conta: quanti attaccano quella casa e quanti la difendono?',
  fork: "Occhio alle case da cui un pezzo avversario può attaccarne due dei tuoi.",
  line: 'Attenzione quando due tuoi pezzi stanno in fila sulla stessa colonna, traversa o diagonale.',
  tactic: "Chiediti sempre: qual è la mossa più fastidiosa che l'avversario può giocare adesso?",
  capture: 'A ogni turno guarda prima gli scacchi, poi le catture, poi le minacce.',
  castle: 'In apertura porta il re al sicuro: evita di perdere il diritto di arroccare.',
  queen: 'In apertura sviluppa prima cavalli e alfieri: la donna uscita presto diventa un bersaglio.',
  shield: "I pedoni davanti al re arroccato sono il suo riparo: muovili solo se serve.",
}

const mateFor = (s: Score, color: Color) => ('mate' in s ? (color === 'white' ? s.mate : -s.mate) : 0)
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Come si perde il pezzo catturato dalla risposta: la causa, non solo l'effetto. */
function blame(move: Move, reply: Move, replyGain: number): { text: string; lesson: string } | null {
  const lostPiece: Target = { type: reply.captured!, square: reply.to }
  const taker = THE[reply.piece]
  const it = she(lostPiece.type) ? 'la' : 'lo'
  const before = new Chess(move.before)
  const after = new Chess(move.after)
  const san = sanIt(reply.san)
  if (reply.to === move.to) {
    if (move.captured) return { text: `La cattura non conviene: con ${san} ${taker} riprende ${THE[lostPiece.type]}.`, lesson: LESSON.trade }
    return { text: `Porta ${THE[lostPiece.type]} in ${reply.to}, dove ${taker} può catturar${it} con ${san}.`, lesson: LESSON.square }
  }
  const already = exposed(move.before, move.color).find((p) => p.square === reply.to)
  if (already && already.gain >= Math.min(replyGain, 2)) {
    return { text: `${capital(at(lostPiece))} era già sotto attacco e la mossa non ${it} salva: ${san} ${it} cattura.`, lesson: LESSON.ignored }
  }
  const guarded = before.attackers(reply.to, move.color).includes(move.from)
  if (guarded && !after.attackers(reply.to, move.color).includes(move.to)) {
    return { text: `Spostando ${THE[move.piece]} toglie la difesa ${TO[lostPiece.type]} in ${reply.to}: ${san} ${it} cattura.`, lesson: LESSON.guard }
  }
  if (!before.attackers(reply.to, reply.color).includes(reply.from) && after.attackers(reply.to, reply.color).includes(reply.from)) {
    return { text: `Spostando ${THE[move.piece]} apre la linea ${TO[reply.piece]}: ${san} cattura ${THE[lostPiece.type]}.`, lesson: LESSON.opened }
  }
  if (after.attackers(reply.to, move.color).length === 0) {
    return { text: `Lascia ${at(lostPiece)} senza difesa: ${san} ${it} cattura gratis.`, lesson: LESSON.hanging }
  }
  return replyGain > 0 ? { text: `Lascia ${at(lostPiece)} poco difes${she(lostPiece.type) ? 'a' : 'o'}: ${san} ${it} cattura.`, lesson: LESSON.hanging } : null
}

/** La tattica con cui l'avversario punisce la mossa, subito o dopo la prossima risposta. */
function punish(moves: Move[]): { text: string; lesson: string; show: string } | null {
  for (const i of [0, 2]) {
    const m = moves[i]
    if (!m) break
    const fork = forkText(m)
    const line = fork ? '' : lineText(m)
    if (!fork && !line) continue
    const intro = i === 0 ? 'Permette' : `Dopo ${sanIt(moves[0].san)} e ${sanIt(moves[1].san)} arriva`
    const show = fork ? 'Mostra il doppio attacco' : discovery(m) ? "Mostra l'attacco di scoperta" : alignment(m)?.kind === 'pin' ? "Mostra l'inchiodatura" : "Mostra l'infilata"
    return { text: `${intro} ${sanIt(m.san)}, che ${fork || line}.`, lesson: fork ? LESSON.fork : LESSON.line, show }
  }
  return null
}

/** Difetti che si vedono senza perdere materiale: re, sviluppo, pedoni davanti al re. */
function weakness(move: Move): { text: string; lesson: string } | null {
  const before = new Chess(move.before)
  const rights = before.getCastlingRights(move.color)
  const left = new Chess(move.after).getCastlingRights(move.color)
  const early = phaseOf(move.before) === 'opening'
  if (early && !move.san.startsWith('O-O') && (rights.k || rights.q) && !left.k && !left.q) {
    return { text: 'Rinuncia al diritto di arroccare: il re resta al centro.', lesson: LESSON.castle }
  }
  const minor = pieces(before, move.color).filter((p) => HOME[p.type]?.includes(p.square) && p.square[1] === HOME_RANK[move.color]).length
  if (early && move.piece === 'q' && !move.captured && minor >= 3) return { text: 'La donna esce troppo presto, con gli altri pezzi ancora fermi.', lesson: LESSON.queen }
  const king = pieces(before, move.color).find((p) => p.type === 'k')!.square
  if (move.piece === 'p' && /[abcfgh]/.test(move.from[0]) && /[bcgh]/.test(king[0]) && king[1] === HOME_RANK[move.color] && forward(move.color, move.from) === 2 &&
    Math.abs(king.charCodeAt(0) - move.from.charCodeAt(0)) <= 1 && officers(before) > 6) {
    return { text: 'Indebolisce il riparo del re.', lesson: LESSON.shield }
  }
  return null
}

/** Mosse giuste: che cosa ottengono, e quanto conta. */
function praise(input: CommentInput, win: number): string {
  const { move, previous, verdict, bestLine, replyLine } = input
  const found = ideas(move, previous)
  const [first, second] = found
  const parts: string[] = []
  if (first) {
    // Due idee nella stessa frase solo se restano brevi.
    const join = second && !first.includes(':') && !second.includes(':') && first.length + second.length < 90
    parts.push(`${capital(first)}${join ? `${first.includes(', ') ? ',' : ''} e ${second}` : first === 'dà scacco' ? ' e obbliga a rispondere' : ''}.`)
  }
  const gain = materialSwing(move.before, [move.lan, ...replyLine], move.color)
  const quick = move.captured && VALUE[move.captured] >= gain
  if (gain >= 2 && !quick && replyLine.length) {
    const won = tradeText(move.before, [move.lan, ...replyLine], move.color)
    if (won) parts.push(first ? `Nel seguito guadagna ${won}.` : `Prepara il guadagno di materiale: con il seguito giusto vale ${won}.`)
  }
  if (verdict === 'great') parts.push("Era l'unica mossa buona: tutte le altre peggioravano molto la posizione.")
  else if (verdict === 'good') {
    const best = playLine(move.before, bestLine.slice(0, 1))[0]
    const why = best && best.lan !== move.lan ? reason(best, previous) : ''
    if (why && why !== first) parts.push(`Ancora più precisa ${sanIt(best!.san)}, che ${why}.`)
  }
  if (move.captured && VALUE[move.captured] === VALUE[move.piece] && move.captured !== 'p' && win >= 80) parts.push('Con il vantaggio, cambiare i pezzi avvicina la vittoria.')
  if (!parts.length) {
    const keeps = win >= 62 ? 'conserva il vantaggio' : win > 38 ? "tiene l'equilibrio" : 'limita i danni, ma la posizione resta difficile'
    parts.push(`${verdict === 'best' ? 'La scelta più precisa' : 'Mossa solida'}: ${keeps}.`)
  }
  return parts.join(' ')
}

export function explain(input: CommentInput): Comment {
  const { move, previous, verdict, before, after, bestLine, replyLine, opening } = input
  const plain = (text: string): Comment => ({ text, lesson: '' })
  if (move.san.endsWith('#')) return plain('Scacco matto.')
  if (verdict === 'forced') return plain("Era l'unica mossa possibile.")
  const why = reason(move, previous)
  if (verdict === 'book') return plain(`${opening ? `Mossa di teoria: ${opening}.` : 'Mossa di teoria.'}${why ? ` ${capital(why)}.` : ''}`)

  const color: Color = move.color === 'w' ? 'white' : 'black'
  const winNow = winPercent(after, color)
  const now = standing(winNow)

  if (verdict === 'brilliant') {
    const piece = sacrificed(move)
    const mate = mateFor(after, color)
    const line = [move.lan, ...replyLine]
    const won = materialSwing(move.before, line, move.color) >= 1 ? tradeText(move.before, line, move.color) : ''
    return plain(`Un sacrificio che funziona: offre ${piece ? THE[piece] : 'materiale'}, ${mate > 0 ? `ma arriva il matto in ${mate}` : won ? `ma nel seguito guadagna ${won}` : `e la posizione resta ${now}`}. Guarda che cosa succede se l'avversario accetta.`)
  }
  if (!isError(verdict)) return plain(praise(input, winNow))

  const best = playLine(move.before, bestLine.slice(0, 1))[0]
  const bestSan = best ? sanIt(best.san) : ''
  const bestWhy = best ? reason(best, previous) : ''
  const replies = playLine(move.after, replyLine)
  const reply = replies[0]
  const replySan = reply ? sanIt(reply.san) : ''
  const played = [move.lan, ...replyLine]
  const lost = -materialSwing(move.before, played, move.color)
  const missed = materialSwing(move.before, bestLine, move.color)
  const hadMate = mateFor(before, color)
  const getsMated = -mateFor(after, color)

  const parts: string[] = []
  let lesson = ''
  let show = ''
  let namedBest = false

  if (getsMated > 0 && hadMate >= 0 && reply) {
    parts.push(getsMated === 1 ? `Permette ${replySan.replace('#', '')}, scacco matto.` : `Permette lo scacco matto in ${getsMated}, che comincia con ${replySan}.`)
    lesson = LESSON.mated
    show = 'Mostra il matto'
  } else if (hadMate > 0 && mateFor(after, color) <= 0) {
    parts.push(hadMate === 1 ? `C'era ${bestSan.replace('#', '')}, scacco matto.` : `C'era lo scacco matto in ${hadMate}, a partire da ${bestSan}.`)
    lesson = LESSON.mateMissed
    namedBest = true
  } else if (lost >= 1 && reply) {
    const gain = reply.captured ? exposed(move.after, move.color).find((p) => p.square === reply.to)?.gain ?? 0 : 0
    const direct = reply.captured && gain >= 1 && lost >= gain - 1 ? blame(move, reply, gain) : null
    const trick = direct && gain >= Math.min(lost, 3) ? null : punish(replies)
    const cause = trick ?? direct
    const total = tradeText(move.before, played, foe(move.color))
    if (cause) {
      parts.push(cause.text)
      lesson = cause.lesson
      // Il conto finale serve solo se dice qualcosa in più del pezzo appena nominato.
      if (total && !(direct && !trick && total === PIECE[reply.captured!])) parts.push(`Nel seguito perde ${total}.`)
    } else {
      const does = reason(reply, move)
      parts.push(`${capital(`perde ${total || 'materiale'}`)}: la risposta forte è ${replySan}${does ? `, che ${does}` : ''}.`)
      lesson = LESSON.tactic
    }
    show = trick?.show ?? (reply.captured && direct ? 'Mostra il pezzo perso' : 'Mostra come si perde')
  } else if (missed >= 1 && best) {
    const won = tradeText(move.before, bestLine, move.color)
    const bare = best.captured && won === PIECE[best.captured]
    parts.push(`C'era ${bestSan}, che ${bestWhy || `guadagna ${won || 'materiale'}`}${bestWhy && won && !bare ? `. Nel seguito si guadagna ${won}` : ''}.`)
    lesson = LESSON.capture
    namedBest = true
  } else {
    const weak = weakness(move)
    if (weak) {
      parts.push(weak.text)
      lesson = weak.lesson
    }
    const does = reply ? reason(reply, move) : ''
    if (reply) parts.push(does ? `${weak ? "Ora l'avversario può giocare" : "L'avversario può giocare"} ${replySan}, che ${does}.` : weak ? '' : `Non perde materiale, ma dopo ${replySan} l'avversario gioca più facilmente.`)
    show = 'Mostra la risposta'
  }

  if (verdict === 'miss') parts.unshift("L'avversario aveva appena sbagliato, ma l'occasione sfuma.")
  const was = standing(winPercent(before, color))
  if (isSerious(verdict) && was !== now) parts.push(`La posizione passa da ${was} a ${now}.`)
  if (best && !namedBest) parts.push(`Meglio ${bestSan}${bestWhy ? `, che ${bestWhy}` : ''}.`)
  return { text: parts.filter(Boolean).join(' '), lesson: isSerious(verdict) ? lesson : '', show: show || undefined }
}
