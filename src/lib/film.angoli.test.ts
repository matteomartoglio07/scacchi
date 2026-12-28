import { expect, it } from 'vitest'
import { film } from '../testing/film'

// Una partita per file: vitest esegue i file in parallelo.
it('angoli imprecisi', () => {
  expect(film({}, { jitter: 3 }).asked).toBeLessThanOrEqual(3)
}, 60000)
