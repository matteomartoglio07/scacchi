import { expect, it } from 'vitest'
import { film } from '../testing/film'

// Una partita per file: vitest esegue i file in parallelo.
it('telecamera a 45 gradi', () => {
  expect(film({ elevation: 45 }, { game: 1 }).asked).toBeLessThanOrEqual(3)
}, 60000)
