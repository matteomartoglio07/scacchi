import { useEffect, useState } from 'preact/hooks'
import { normaliseUsername } from '../lib/chesscom'
import type { Progress } from '../lib/puzzles'
import { eraseAll, loadProgress, loadRead, loadReviewed, type Profile } from '../lib/store'
import { RestoreCopy, SaveCopy } from './Backup'
import { Install } from './Install'
import { ConnectForm } from './Login'

export function ProfilePage({ profile, onSave, onLeave }: { profile: Profile; onSave: (p: Profile) => void; onLeave: () => void }) {
  const [stats, setStats] = useState<{ progress: Progress; reviewed: number; read: number }>()
  const [confirm, setConfirm] = useState(false)
  useEffect(() => {
    Promise.all([loadProgress(profile.startRating), loadReviewed(), loadRead()])
      .then(([progress, reviewed, read]) => setStats({ progress, reviewed: reviewed.length, read: read.length }))
  }, [])

  return (
    <>
      <header class="who">
        {profile.avatar && <img src={profile.avatar} alt="" width="72" height="72" />}
        <h1>{profile.name}</h1>
      </header>
      {stats && (
        <table class="facts">
          <tbody>
            <tr><th scope="row">Punteggio nelle tattiche</th><td>{stats.progress.rating}</td></tr>
            <tr><th scope="row">Esercizi risolti</th><td>{Object.values(stats.progress.done).filter(Boolean).length}</td></tr>
            <tr><th scope="row">Serie migliore</th><td>{stats.progress.best}</td></tr>
            <tr><th scope="row">Partite riviste</th><td>{stats.reviewed}</td></tr>
            <tr><th scope="row">Partite del libro lette</th><td>{stats.read}</td></tr>
          </tbody>
        </table>
      )}
      <section>
        <h2>Account chess.com</h2>
        {profile.chesscom ? (
          <p>Collegato come <strong>{profile.chesscom}</strong>. <button class="link" onClick={() => onSave({ ...profile, chesscom: undefined, avatar: undefined })}>Scollega</button></p>
        ) : (
          <ConnectForm action="Collega" onFound={(p) => onSave({ ...profile, name: p.username, chesscom: normaliseUsername(p.username), avatar: p.avatar, startRating: p.rating ? Math.max(500, p.rating) : profile.startRating })} />
        )}
      </section>
      <section>
        <h2>App sul telefono</h2>
        <Install />
      </section>
      <section class="stack">
        <h2>Copia di sicurezza</h2>
        <p>Salva in un file i tuoi progressi: esercizi, errori da ripassare e partite dal vivo. Ti serve se cambi telefono o per continuare sul PC.</p>
        <SaveCopy />
        <RestoreCopy replaces />
      </section>
      <section>
        <h2>Dati su questo dispositivo</h2>
        <p>Partite, analisi e progressi sono salvati solo qui. Uscendo vengono cancellati: prima salva una copia.</p>
        {confirm ? (
          <div class="actions">
            <button class="danger" onClick={async () => { await eraseAll(); onLeave() }}>Esci e cancella tutto</button>
            <button class="secondary" onClick={() => setConfirm(false)}>Resta</button>
          </div>
        ) : <button class="secondary" onClick={() => setConfirm(true)}>Esci</button>}
      </section>
    </>
  )
}
