import { expect, it } from 'vitest'
import { film } from '../testing/film'

// Una partita per file: vitest esegue i file in parallelo.
it('dalla parte del Nero, di sbieco', () => {
  expect(film({ elevation: 55, around: 200 }).asked).toBeLessThanOrEqual(3)
}, 60000)
