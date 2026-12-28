import { expect, it } from 'vitest'
import { film } from '../testing/film'

// Una partita per file: vitest esegue i file in parallelo.
it('poca luce', () => {
  expect(film({ light: 0.45, noise: 7 }, { game: 3 }).asked).toBeLessThanOrEqual(3)
}, 60000)
