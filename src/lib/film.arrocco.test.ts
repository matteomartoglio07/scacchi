import { expect, it } from 'vitest'
import { film } from '../testing/film'

// Una partita per file: vitest esegue i file in parallelo.
it('arrocco mezzo nascosto', () => {
  expect(film({ elevation: 50, around: 180 }, { game: 4, jitter: 2, limit: 30 }).asked).toBeLessThanOrEqual(3)
}, 60000)
