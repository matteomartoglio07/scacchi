import { expect, it } from 'vitest'
import { film } from '../testing/film'

// Una partita per file: vitest esegue i file in parallelo.
it('telecamera di lato', () => {
  expect(film({ elevation: 55, around: 90 }, { game: 2 }).asked).toBeLessThanOrEqual(3)
}, 60000)
