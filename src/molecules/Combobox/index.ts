// `import { Combobox } from 'goniui/combobox'`, or `import * as Combobox from 'goniui/combobox'`
// then `<Combobox.Root … />`.
export {
  Combobox,
  type ComboboxMultipleProps,
  type ComboboxOption,
  type ComboboxProps,
  type ComboboxSingleProps,
  comboboxVariants,
  Combobox as Root,
} from './Combobox'
export {
  DEFAULT_SIMILARITY_THRESHOLD,
  findMostSimilar,
  levenshteinDistance,
  normalizeForComparison,
  similarity,
} from './similarity'
