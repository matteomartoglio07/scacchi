import { expect, it } from 'vitest'
import { film } from '../testing/film'

// Una partita per file: vitest esegue i file in parallelo.
it('telecamera dall’alto', () => {
  expect(film({ elevation: 80 }).asked).toBeLessThanOrEqual(3)
}, 60000)
