/** Lowercase, accent-free and separator-free form of a string, used to compare labels. */
export function normalizeForComparison(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[\s_-]+/g, '')
}

/** Levenshtein edit distance between two strings. */
export function levenshteinDistance(source: string, target: string): number {
  if (source === target) return 0
  if (source.length === 0) return target.length
  if (target.length === 0) return source.length

  let previousRow = Array.from({ length: target.length + 1 }, (_, columnIndex) => columnIndex)
  for (let rowIndex = 1; rowIndex <= source.length; rowIndex += 1) {
    const currentRow = [rowIndex]
    for (let columnIndex = 1; columnIndex <= target.length; columnIndex += 1) {
      const substitutionCost = source[rowIndex - 1] === target[columnIndex - 1] ? 0 : 1
      currentRow[columnIndex] = Math.min(
        previousRow[columnIndex] + 1,
        currentRow[columnIndex - 1] + 1,
        previousRow[columnIndex - 1] + substitutionCost
      )
    }
    previousRow = currentRow
  }
  return previousRow[target.length]
}

/**
 * Similarity score between 0 (nothing in common) and 1 (identical once case,
 * accents, spaces, dashes and underscores are ignored): `1 - distance / longest length`.
 */
export function similarity(first: string, second: string): number {
  const normalizedFirst = normalizeForComparison(first)
  const normalizedSecond = normalizeForComparison(second)
  const longestLength = Math.max(normalizedFirst.length, normalizedSecond.length)
  if (longestLength === 0) return 1
  return 1 - levenshteinDistance(normalizedFirst, normalizedSecond) / longestLength
}

export const DEFAULT_SIMILARITY_THRESHOLD = 0.7

/**
 * The candidate closest to `input`, when its similarity reaches `threshold`.
 * An identical candidate (score 1 after normalization) counts: `Dark Mode` and
 * `dark-mode` are the same tag.
 */
export function findMostSimilar<Candidate>(
  input: string,
  candidates: readonly Candidate[],
  getText: (candidate: Candidate) => string,
  threshold: number = DEFAULT_SIMILARITY_THRESHOLD
): Candidate | undefined {
  let best: Candidate | undefined
  let bestScore = 0
  for (const candidate of candidates) {
    const score = similarity(input, getText(candidate))
    if (score >= threshold && score > bestScore) {
      best = candidate
      bestScore = score
    }
  }
  return best
}
