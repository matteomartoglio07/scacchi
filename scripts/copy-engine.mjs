// Copia il motore Stockfish (versione leggera, un solo thread) tra i file pubblici dell'app.
import { copyFileSync, mkdirSync } from 'node:fs'

const from = new URL('../node_modules/stockfish/bin/', import.meta.url)
const to = new URL('../public/engine/', import.meta.url)
mkdirSync(to, { recursive: true })
for (const ext of ['js', 'wasm']) {
  copyFileSync(new URL(`stockfish-19-lite-single.${ext}`, from), new URL(`stockfish.${ext}`, to))
}
copyFileSync(new URL('../Copying.txt', from), new URL('LICENSE.txt', to))
