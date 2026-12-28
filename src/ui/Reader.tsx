import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { BOOK_GAMES, pageIndex } from '../data/book'
import { playLine, sanIt } from '../lib/comment'
import { markRead } from '../lib/store'
import { Board } from './Board'
import { Icon } from './icons'

export function Reader({ id }: { id: string }) {
  const index = BOOK_GAMES.findIndex((g) => g.id === id)
  const game = BOOK_GAMES[index]
  const moves = useMemo(() => {
    if (!game) return []
    const chess = new Chess()
    chess.loadPgn(game.moves)
    return chess.history({ verbose: true })
  }, [])
  const [page, setPage] = useState(0) // 0 = introduzione
  const [at, setAt] = useState(0)
  const [guess, setGuess] = useState<'open' | 'wrong' | 'found' | 'shown' | null>(null)
  const [trial, setTrial] = useState<{ fen: string; uci: string } | null>(null)
  const [resets, setResets] = useState(0)

  const current = page > 0 ? game?.pages[page - 1] : undefined
  const end = current ? pageIndex(current.at) : 0
  const start = page > 1 ? pageIndex(game.pages[page - 2].at) : 0
  const waiting = guess === 'open' || guess === 'wrong'
  const stop = waiting ? end - 1 : end
  const [auto, setAuto] = useState(false)

  const open = (n: number) => {
    if (n < 0 || n > game.pages.length) return
    setPage(n)
    setTrial(null)
    const back = n < page
    const target = n ? pageIndex(game.pages[n - 1].at) : 0
    setGuess(n && !back && game.pages[n - 1].guess ? 'open' : null)
    setAuto(!back)
    setAt(back ? target : n > 1 ? pageIndex(game.pages[n - 2].at) : 0)
    if (n === game.pages.length) markRead(id)
  }

  // Le mosse della pagina scorrono da sole fino al punto commentato.
  useEffect(() => {
    if (!auto || at >= stop) return
    const t = setTimeout(() => setAt(at + 1), 550)
    return () => clearTimeout(t)
  }, [auto, at, stop])

  useEffect(() => {
    if (guess !== 'wrong') return
    const t = setTimeout(() => { setTrial(null); setResets((r) => r + 1); setGuess('open') }, 900)
    return () => clearTimeout(t)
  }, [guess])

  const nav = useRef(open)
  nav.current = open
  const pageRef = useRef(page)
  pageRef.current = page
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') nav.current(pageRef.current + 1)
      else if (e.key === 'ArrowLeft') nav.current(pageRef.current - 1)
      else return
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  if (!game) return <><h1>Partita non trovata</h1><a class="secondary" href="#/libro">Torna al libro</a></>

  const answer = (uci: string) => {
    if (uci === moves[end - 1].lan) {
      setGuess('found')
      setAt(end)
      return
    }
    const played = playLine(moves[end - 1].before, [uci])[0]
    if (played) setTrial({ fen: played.after, uci })
    setGuess('wrong')
  }
  const side = moves[end - 1]?.color === 'b' ? 'il Nero' : 'il Bianco'
  const orientation = game.result === '1-0' ? 'white' : 'black'
  const nextGame = BOOK_GAMES[index + 1]
  const lastPage = page === game.pages.length
  const shown = waiting ? end - 1 : end

  return (
    <div class="review reader">
      <header class="page-head">
        <a class="back" href="#/libro"><Icon name="back" />Il libro</a>
        <h1>{game.title}</h1>
        <p class="quiet">{game.white} contro {game.black}. {game.place}, {game.year}</p>
      </header>
      <div class="desk">
        <div class="table">
          <Board fen={trial?.fen ?? (at ? moves[at - 1].after : moves[0].before)} orientation={orientation}
            last={trial?.uci ?? (at ? moves[at - 1].lan : undefined)} reset={resets}
            tint={guess === 'wrong' ? 'wrong' : guess === 'found' && at === end ? 'right' : undefined}
            onMove={guess === 'open' && at === stop ? answer : undefined}
            label={at ? `Posizione dopo ${sanIt(moves[at - 1].san)}` : 'Posizione iniziale'} />
        </div>
        <article class="notes leaf">
          {page === 0 ? <p class="opening-text">{game.intro}</p> : (
            <>
              <p class="moves">
                {moves.slice(start, shown).map((m, i) => {
                  const n = start + i
                  const label = n % 2 === 0 ? `${n / 2 + 1}. ` : i === 0 ? `${(n + 1) / 2}… ` : ''
                  return <button key={n} aria-current={at === n + 1 ? 'step' : undefined} onClick={() => { setAuto(false); setAt(n + 1) }}>{label}{sanIt(m.san)}</button>
                })}
              </p>
              <div aria-live="polite">
                {waiting ? (
                  <>
                    <h2>Che cosa gioca {side}?</h2>
                    <p>{guess === 'wrong' ? 'Non è la mossa giocata. Prova ancora.' : current!.guess}</p>
                    <button class="secondary" onClick={() => { setTrial(null); setGuess('shown'); setAuto(true) }}>Mostra la mossa</button>
                  </>
                ) : (
                  <>
                    {guess === 'found' && <h2 class="found-it">L'hai trovata: {sanIt(moves[end - 1].san)}</h2>}
                    <p>{current!.text}</p>
                  </>
                )}
              </div>
              {lastPage && !waiting && <p class="lesson"><strong>Da ricordare:</strong> {game.lesson}.</p>}
            </>
          )}
          <nav class="pager" aria-label="Pagine">
            <button class="secondary" disabled={page === 0} onClick={() => open(page - 1)}>Indietro</button>
            <span class="quiet">{page === 0 ? 'Introduzione' : `Pagina ${page} di ${game.pages.length}`}</span>
            {!lastPage ? <button class="primary" onClick={() => open(page + 1)}>{page === 0 ? 'Inizia' : 'Avanti'}</button>
              : nextGame ? <a class="primary" href={`#/libro/${nextGame.id}`}>Partita successiva</a> : <a class="primary" href="#/libro">Torna al libro</a>}
          </nav>
        </article>
      </div>
    </div>
  )
}
