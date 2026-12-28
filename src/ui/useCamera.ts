import { useEffect, useRef, useState } from 'preact/hooks'
import type { Picture } from '../lib/vision'

/** Telefoni e tablet. Un iPad si presenta come un Mac, ma con lo schermo a tocco. */
export const isHandheld = () =>
  /Android|iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)

function problem(err: unknown): string {
  const name = err instanceof Error ? err.name : ''
  if (name === 'NotAllowedError') return 'La telecamera è bloccata. Consentila per questo sito nelle impostazioni del browser, poi riprova.'
  if (name === 'NotFoundError') return 'Non trovo una telecamera su questo dispositivo.'
  if (name === 'NotReadableError') return 'La telecamera è usata da un’altra app. Chiudila e riprova.'
  return 'La telecamera non si è aperta. Riprova.'
}

/** Larghezza a cui si riduce l'immagine: basta per 64 case e non scalda il telefono. */
const WIDTH = 560

export function useCamera() {
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const [error, setError] = useState('')
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let stream: MediaStream | undefined
    let alive = true
    let lock: WakeLockSentinel | undefined
    const awake = () => {
      if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { if (alive) lock = l; else l.release() }).catch(() => {})
    }
    ;(async () => {
      if (!navigator.mediaDevices) return setError('La telecamera funziona solo da un indirizzo sicuro, che inizia con https.')
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } })
        if (!alive || !video.current) return stream.getTracks().forEach((t) => t.stop())
        stream.getVideoTracks()[0].onended = () => alive && setError('La telecamera si è interrotta. La partita è salvata: riattivala per continuare.')
        video.current.srcObject = stream
        await video.current.play()
        awake()
      } catch (err) {
        if (alive) setError(problem(err))
      }
    })()
    const resume = () => {
      awake()
      if (document.visibilityState === 'visible') video.current?.play().catch(() => {})
    }
    document.addEventListener('visibilitychange', resume)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', resume)
      stream?.getTracks().forEach((t) => t.stop())
      lock?.release().catch(() => {})
    }
  }, [attempt])

  const measure = () => {
    const v = video.current
    if (v?.videoWidth) setSize((s) => (s?.width === v.videoWidth && s.height === v.videoHeight ? s : { width: v.videoWidth, height: v.videoHeight }))
  }
  const grab = (): Picture | null => {
    const v = video.current
    if (!v || v.readyState < 2 || !v.videoWidth) return null
    const c = (canvas.current ??= document.createElement('canvas'))
    const height = Math.round((WIDTH * v.videoHeight) / v.videoWidth)
    if (c.width !== WIDTH || c.height !== height) [c.width, c.height] = [WIDTH, height]
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(v, 0, 0, WIDTH, height)
    return ctx.getImageData(0, 0, WIDTH, height)
  }
  const retry = () => { setError(''); setAttempt((a) => a + 1) }
  return { video, error, size, measure, grab, retry }
}
