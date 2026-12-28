// Rigenera le icone PNG con lo stesso disegno di public/icon.svg, senza dipendenze.
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

function colour(x, y) {
  const half = 30 + ((y - 246) / 110) * 34
  const pawn = Math.hypot(x - 256, y - 170) < 58 || (y >= 222 && y < 246 && x >= 196 && x < 316) ||
    (y >= 246 && y < 356 && Math.abs(x - 256) < half) || (y >= 356 && y < 400 && x >= 168 && x < 344)
  if (pawn) return [246, 189, 69]
  return x < 256 === y < 256 ? [35, 70, 80] : [16, 36, 42]
}
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}
for (const size of [192, 512]) {
  const rows = Buffer.alloc(size * (size * 3 + 1))
  const S = 4
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let c = 0; c < 3; c++) {
    let sum = 0
    for (let i = 0; i < S * S; i++) sum += colour(((x + ((i % S) + 0.5) / S) * 512) / size, ((y + (Math.floor(i / S) + 0.5) / S) * 512) / size)[c]
    rows[y * (size * 3 + 1) + 1 + x * 3 + c] = Math.round(sum / (S * S))
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(size, 0)
  head.writeUInt32BE(size, 4)
  head.set([8, 2, 0, 0, 0], 8)
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
  writeFileSync(new URL(`../public/icon-${size}.png`, import.meta.url), png)
}
