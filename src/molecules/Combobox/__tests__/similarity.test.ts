import { describe, expect, it } from 'vitest'

import { findMostSimilar, levenshteinDistance, similarity } from '../similarity'

describe('similarity', () => {
  it('computes the Levenshtein distance', () => {
    expect(levenshteinDistance('kitten', 'sitting')).toBe(3)
    expect(levenshteinDistance('', 'abc')).toBe(3)
  })

  it('ignores case, accents and separators', () => {
    expect(similarity('Dark Mode', 'dark-mode')).toBe(1)
    expect(similarity('Été', 'ete')).toBe(1)
  })

  it('scores unrelated strings low and near strings high', () => {
    expect(similarity('casual', 'casuel')).toBeGreaterThan(0.8)
    expect(similarity('casual', 'formal')).toBeLessThan(0.5)
  })

  it('finds the closest candidate above the threshold', () => {
    const tags = ['casual', 'formal', 'sport']
    expect(findMostSimilar('casuel', tags, (tag) => tag)).toBe('casual')
    expect(findMostSimilar('zzzzzz', tags, (tag) => tag)).toBeUndefined()
  })
})
