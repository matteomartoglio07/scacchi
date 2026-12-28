import type { Verdict } from '../lib/judge'

interface Meta { label: string; name: string; sign: string }

/** Nomi e ordine della revisione di chess.com. Il segno accompagna sempre il colore. */
export const VERDICTS: Record<Verdict, Meta> = {
  brilliant: { label: 'geniale', name: 'Geniale', sign: '!!' },
  great: { label: 'una grande mossa', name: 'Grande', sign: '!' },
  best: { label: 'la migliore', name: 'Migliore', sign: '★' },
  excellent: { label: 'ottima', name: 'Ottima', sign: '✓' },
  good: { label: 'buona', name: 'Buona', sign: '•' },
  book: { label: 'teoria', name: 'Teoria', sign: 'T' },
  forced: { label: 'obbligata', name: 'Obbligata', sign: '=' },
  inaccuracy: { label: "un'imprecisione", name: 'Imprecisione', sign: '?!' },
  mistake: { label: 'un errore', name: 'Errore', sign: '?' },
  miss: { label: 'una mossa mancata', name: 'Mossa mancata', sign: '×' },
  blunder: { label: 'un errore grave', name: 'Errore grave', sign: '??' },
}

export const Badge = ({ v }: { v: Verdict }) => <span class={`badge v-${v}`} aria-hidden="true">{VERDICTS[v].sign}</span>
