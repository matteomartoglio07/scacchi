import { useEffect, useState } from 'preact/hooks'

interface PromptEvent extends Event { prompt: () => Promise<unknown> }
let offered: PromptEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((f) => f())
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offered = e as PromptEvent; notify() })
addEventListener('appinstalled', () => { offered = null; notify() })

const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)
/** Indirizzo provvisorio sulla rete di casa: il browser non permette di installare da qui. */
const isTrial = () => /^(\d+\.){3}\d+$/.test(location.hostname) && location.hostname !== '127.0.0.1'

/** Invito a installare. Con `brief` compare solo quando si può fare subito. */
export function Install({ brief = false }: { brief?: boolean }) {
  const [, redraw] = useState(0)
  useEffect(() => {
    const f = () => redraw((n) => n + 1)
    listeners.add(f)
    return () => { listeners.delete(f) }
  }, [])
  if (installed()) return brief ? null : <p>L'app è installata su questo dispositivo.</p>
  if (offered) {
    return (
      <div class="install">
        <p><strong>Installa l'app.</strong> La apri dalla schermata Home, a tutto schermo e anche senza internet.</p>
        <button class="primary" onClick={async () => { const e = offered; offered = null; await e?.prompt(); notify() }}>Installa</button>
      </div>
    )
  }
  if (brief) return null
  if (isTrial()) return <p>Questo è l'indirizzo di prova: da qui l'app non si può installare. Servirà l'indirizzo definitivo.</p>
  if (isApple()) return <p>In Safari tocca <strong>Condividi</strong>, poi <strong>Aggiungi alla schermata Home</strong>.</p>
  return <p>Apri il menu del browser e scegli <strong>Installa app</strong> o <strong>Aggiungi a schermata Home</strong>.</p>
}
