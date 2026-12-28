import { useRef, useState } from 'preact/hooks'
import { backupName, BackupError, contents, createBackup, readBackup, restoreBackup, type Backup } from '../lib/backup'

const day = new Intl.DateTimeFormat('it', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const explain = (e: unknown) => (e instanceof BackupError ? e.message : 'Qualcosa non ha funzionato. Riprova.')

export function SaveCopy() {
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null)
  const save = async () => {
    try {
      const copy = await createBackup()
      const url = URL.createObjectURL(new Blob([JSON.stringify(copy)], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = backupName(copy)
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setNote({ text: `Cerca ${a.download} tra i download e conservalo in un posto sicuro, per esempio su Drive.` })
    } catch (e) {
      setNote({ text: explain(e), bad: true })
    }
  }
  return (
    <>
      <button class="primary" onClick={save}>Salva una copia</button>
      {note && <p class={note.bad ? 'error' : 'good-sign'} role={note.bad ? 'alert' : 'status'}>{note.text}</p>}
    </>
  )
}

/** Con `replaces` chiede conferma, perché i dati presenti vengono sostituiti. */
export function RestoreCopy({ replaces }: { replaces: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [copy, setCopy] = useState<Backup | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pick = async (e: Event & { currentTarget: HTMLInputElement }) => {
    const box = e.currentTarget
    const file = box.files?.[0]
    if (!file) return
    setError('')
    setCopy(null)
    try {
      setCopy(await readBackup(file))
    } catch (err) {
      setError(explain(err))
    }
    box.value = '' // così si può scegliere di nuovo lo stesso file
  }
  const restore = async () => {
    setBusy(true)
    try {
      await restoreBackup(copy!)
      location.hash = '#/'
      location.reload()
    } catch (err) {
      setError(explain(err))
      setBusy(false)
    }
  }
  const has = copy && contents(copy)
  return (
    <>
      <input ref={input} type="file" accept="application/json,.json" hidden onChange={pick} aria-label="File della copia" />
      {copy && has ? (
        <div class="stack">
          <p>Copia di <strong>{copy.data.profile.name}</strong> del {day.format(copy.date)}: {count(has.exercises, 'esercizio risolto', 'esercizi risolti')}, {count(has.mistakes, 'errore da allenare', 'errori da allenare')}, {count(has.live, 'partita dal vivo', 'partite dal vivo')}.</p>
          {replaces && <p>I progressi che hai adesso su questo dispositivo verranno sostituiti.</p>}
          <div class="actions">
            <button type="button" class={replaces ? 'danger' : 'primary'} disabled={busy} onClick={restore}>{replaces ? 'Sostituisci e ripristina' : 'Ripristina'}</button>
            <button type="button" class="secondary" disabled={busy} onClick={() => setCopy(null)}>Annulla</button>
          </div>
        </div>
      ) : <button type="button" class={replaces ? 'secondary' : 'link'} onClick={() => input.current!.click()}>{replaces ? 'Ripristina' : 'Ripristina una copia'}</button>}
      {error && <p class="error" role="alert">{error}</p>}
    </>
  )
}
