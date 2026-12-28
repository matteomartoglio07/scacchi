import { expect, it } from 'vitest'
import { film } from '../testing/film'

// Una partita per file: vitest esegue i file in parallelo.
it('mosse sfuggite', () => {
  expect(film({}, { skip: 5 }).asked).toBeLessThanOrEqual(3)
}, 60000)
