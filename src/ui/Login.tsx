import { useState } from 'preact/hooks'
import { ChessComError, fetchPlayer, normaliseUsername, type ChessComPlayer } from '../lib/chesscom'
import type { Profile } from '../lib/store'
import { RestoreCopy } from './Backup'
import { MiniBoard } from './Board'

export const LEVELS: [number, string, string][] = [
  [600, 'Principiante', 'Conosco le regole'],
  [1000, 'Intermedio', 'Gioco spesso, sbaglio ancora molto'],
  [1500, 'Avanzato', 'Conosco tattiche e aperture'],
]

/** Campo per collegare chess.com, usato all'accesso e nel profilo. */
export function ConnectForm({ onFound, action }: { onFound: (p: ChessComPlayer) => void; action: string }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: Event) => {
    e.preventDefault()
    if (!normaliseUsername(name)) return setError('Scrivi il tuo nome utente di chess.com.')
    setBusy(true)
    setError('')
    try {
      onFound(await fetchPlayer(name))
    } catch (err) {
      setError(err instanceof ChessComError ? err.message : 'Qualcosa non ha funzionato. Riprova.')
    }
    setBusy(false)
  }
  return (
    <form class="stack" onSubmit={submit} noValidate>
      <label for="user">Nome utente su chess.com</label>
      <input id="user" value={name} onInput={(e) => setName(e.currentTarget.value)} autocapitalize="none" autocomplete="username"
        autocorrect="off" spellcheck={false} aria-describedby="user-help" aria-invalid={!!error} />
      <p id="user-help" class={error ? 'error' : 'quiet'} role={error ? 'alert' : undefined}>
        {error || 'La password non serve: le partite finite sono pubbliche.'}
      </p>
      <button class="primary" disabled={busy}>{busy ? 'Cerco…' : action}</button>
    </form>
  )
}

export function Login({ onDone }: { onDone: (p: Profile) => void }) {
  const [step, setStep] = useState<'user' | 'about'>('user')
  const [player, setPlayer] = useState<ChessComPlayer | null>(null)
  const [name, setName] = useState('')
  const [level, setLevel] = useState(1000)
  const [error, setError] = useState('')

  const finish = (e: Event) => {
    e.preventDefault()
    if (!name.trim()) return setError('Scrivi come vuoi essere chiamato.')
    onDone({
      name: name.trim(), chesscom: player ? normaliseUsername(player.username) : undefined, avatar: player?.avatar,
      startRating: player?.rating ? Math.max(500, player.rating) : level,
    })
  }

  return (
    <div class="login">
      <div class="login-board"><MiniBoard fen="r1b1k1nr/p2p1ppp/n2B4/1p1NPN1P/6P1/3P1Q2/P1P1K3/q5b1 b kq - 1 20" last="e1e2" /></div>
      <div class="login-form">
        <h1>Taccuino di scacchi</h1>
        {step === 'user' ? (
          <>
            <p>Rivedi le tue partite, allenati con le tattiche e leggi le partite che hanno fatto la storia.</p>
            <ConnectForm action="Accedi" onFound={(p) => { setPlayer(p); setName(p.username); setStep('about') }} />
            <button class="link" onClick={() => setStep('about')}>Entra senza chess.com</button>
            <RestoreCopy replaces={false} />
          </>
        ) : (
          <form class="stack" onSubmit={finish} noValidate>
            {player && (
              <p class="found">
                {player.avatar && <img src={player.avatar} alt="" width="56" height="56" />}
                <span><strong>{player.username}</strong><br />{player.rating ? `Punteggio ${player.rating}` : 'Ancora nessun punteggio'}</span>
              </p>
            )}
            <label for="name">Come ti chiami?</label>
            <input id="name" value={name} onInput={(e) => setName(e.currentTarget.value)} autocomplete="given-name" aria-invalid={!!error} aria-describedby="name-help" />
            {error && <p id="name-help" class="error" role="alert">{error}</p>}
            {!player?.rating && (
              <fieldset class="choices">
                <legend>A che livello giochi?</legend>
                {LEVELS.map(([value, label, about]) => (
                  <label key={value}>
                    <input type="radio" name="level" checked={level === value} onChange={() => setLevel(value)} />
                    <span><strong>{label}</strong><small>{about}</small></span>
                  </label>
                ))}
              </fieldset>
            )}
            <button class="primary">Inizia</button>
            <button type="button" class="link" onClick={() => { setPlayer(null); setStep('user') }}>{player ? 'Non sono io' : 'Torna indietro'}</button>
          </form>
        )}
      </div>
    </div>
  )
}
