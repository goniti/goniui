'use client'

import {
  type ChangeEvent,
  type FocusEvent,
  forwardRef,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useState,
} from 'react'
import { tv, type VariantProps } from 'tailwind-variants'

import { Badge } from '@/atoms/Badge'
import { cn } from '@/lib/cn'

import { DEFAULT_SIMILARITY_THRESHOLD, findMostSimilar } from './similarity'

export const comboboxVariants = tv({
  slots: {
    control:
      'flex w-full flex-wrap items-center gap-1.5 rounded-lg border bg-surface text-base text-foreground transition ' +
      'focus-within:ring-2 md:text-sm',
    input:
      'min-w-24 flex-1 bg-transparent text-foreground placeholder:text-foreground-muted focus:outline-none ' +
      'disabled:cursor-not-allowed',
    panel:
      'absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-auto rounded-lg border border-border bg-surface p-1 shadow-lg',
    option:
      'flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-sm text-foreground',
    message: 'px-2.5 py-2 text-sm text-foreground-muted',
  },
  variants: {
    state: {
      default: {
        control: 'border-border focus-within:border-primary-400 focus-within:ring-primary-400/25',
      },
      error: { control: 'border-error focus-within:border-error focus-within:ring-error/25' },
    },
    size: {
      sm: { control: 'min-h-9 px-2.5 py-1' },
      md: { control: 'min-h-11 px-3.5 py-1.5' },
    },
    disabled: { true: { control: 'opacity-50' } },
  },
  defaultVariants: { state: 'default', size: 'md' },
})

export interface ComboboxOption {
  value: string
  label: string
  description?: string
  /** Usage counter shown on the right (e.g. how many items carry this tag). */
  count?: number
}

type TextOrRender<Argument> = string | ((argument: Argument) => ReactNode)

interface ComboboxBaseProps extends VariantProps<typeof comboboxVariants> {
  options: readonly ComboboxOption[]
  id?: string
  name?: string
  className?: string
  placeholder?: string
  disabled?: boolean
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
  /** Text shown when nothing matches the typed value. */
  emptyText?: string
  /**
   * Called with the typed (and normalized) text when the user picks the "Create" row.
   * Return the value to select; return nothing to only clear the input.
   * The "Create" row is only offered when this is provided.
   */
  onCreate?: (input: string) => string | undefined
  /** Applied to the typed text before it is compared and created (e.g. kebab-case). */
  normalizeCreate?: (input: string) => string
  /** Create row text: a template with `{input}` or a render function. */
  createLabel?: TextOrRender<string>
  /** Offer a "Did you mean …?" row when the typed text is close to an existing option. */
  suggestSimilar?: boolean
  /** Minimum similarity (0 to 1) for the suggestion. */
  similarityThreshold?: number
  /** Suggestion row text: a template with `{suggestion}` or a render function. */
  similarLabel?: TextOrRender<string>
  /** Accessible name of a chip's remove button: a template with `{label}` or a render function. */
  removeLabel?: TextOrRender<string>
}

export interface ComboboxSingleProps extends ComboboxBaseProps {
  multiple?: false
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}

export interface ComboboxMultipleProps extends ComboboxBaseProps {
  multiple: true
  value?: readonly string[]
  defaultValue?: readonly string[]
  onValueChange?: (value: string[]) => void
}

export type ComboboxProps = ComboboxSingleProps | ComboboxMultipleProps

type ListItem =
  | { kind: 'option'; option: ComboboxOption }
  | { kind: 'similar'; option: ComboboxOption }
  | { kind: 'create'; input: string }

const DEFAULT_CREATE_LABEL = 'Create "{input}"'
const DEFAULT_SIMILAR_LABEL = 'Did you mean "{suggestion}"?'
const DEFAULT_REMOVE_LABEL = 'Remove {label}'

function renderText(
  template: TextOrRender<string>,
  placeholderName: string,
  argument: string
): ReactNode {
  return typeof template === 'function'
    ? template(argument)
    : template.replace(`{${placeholderName}}`, argument)
}

function matchesQuery(option: ComboboxOption, query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase()
  return (
    option.label.toLowerCase().includes(normalizedQuery) ||
    option.value.toLowerCase().includes(normalizedQuery)
  )
}

function isExactMatch(option: ComboboxOption, text: string): boolean {
  const lowered = text.toLowerCase()
  return option.label.toLowerCase() === lowered || option.value.toLowerCase() === lowered
}

/**
 * Autocomplete input with a filtered listbox (WAI-ARIA combobox pattern).
 * Single or multiple selection (chips), optional creation of new values and
 * "did you mean" hints against near-duplicates.
 */
export const Combobox = forwardRef<HTMLInputElement, ComboboxProps>(function Combobox(props, ref) {
  const {
    options,
    id,
    name,
    className,
    placeholder,
    disabled = false,
    state,
    size,
    emptyText = 'No results',
    onCreate,
    normalizeCreate,
    createLabel = DEFAULT_CREATE_LABEL,
    suggestSimilar = false,
    similarityThreshold = DEFAULT_SIMILARITY_THRESHOLD,
    similarLabel = DEFAULT_SIMILAR_LABEL,
    removeLabel = DEFAULT_REMOVE_LABEL,
  } = props
  const isMultiple = props.multiple === true

  const generatedId = useId()
  const inputId = id ?? `${generatedId}-input`
  const listboxId = `${generatedId}-listbox`

  const [internalValues, setInternalValues] = useState<readonly string[]>(() => {
    const initial = props.defaultValue
    if (Array.isArray(initial)) return initial
    return typeof initial === 'string' && initial !== '' ? [initial] : []
  })
  const [createdOptions, setCreatedOptions] = useState<readonly ComboboxOption[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState<string | null>(null)
  const [activeIndex, setActiveIndex] = useState(-1)

  const controlledValue = props.value
  const selectedValues: readonly string[] =
    controlledValue === undefined
      ? internalValues
      : typeof controlledValue === 'string'
        ? controlledValue === ''
          ? []
          : [controlledValue]
        : controlledValue

  const knownOptions = [
    ...options,
    ...createdOptions.filter(
      (created) => !options.some((option) => option.value === created.value)
    ),
  ]
  const labelOf = (value: string) =>
    knownOptions.find((option) => option.value === value)?.label ?? value

  const updateValues = (next: string[]) => {
    if (controlledValue === undefined) setInternalValues(next)
    if (props.multiple === true) props.onValueChange?.(next)
    else props.onValueChange?.(next[0] ?? '')
  }

  const typedText = query ?? ''
  const trimmedText = typedText.trim()
  const createdText = normalizeCreate ? normalizeCreate(trimmedText) : trimmedText
  const displayedText = query ?? (isMultiple ? '' : labelOf(selectedValues[0] ?? ''))

  const filteredOptions = trimmedText
    ? knownOptions.filter((option) => matchesQuery(option, trimmedText))
    : knownOptions
  const hasExactMatch =
    createdText !== '' &&
    knownOptions.some(
      (option) => isExactMatch(option, trimmedText) || isExactMatch(option, createdText)
    )
  const similarOption =
    suggestSimilar && createdText !== '' && !hasExactMatch
      ? findMostSimilar(createdText, knownOptions, (option) => option.label, similarityThreshold)
      : undefined
  const canCreate = onCreate !== undefined && createdText !== '' && !hasExactMatch

  const items: ListItem[] = [
    ...filteredOptions.map((option): ListItem => ({ kind: 'option', option })),
    ...(similarOption ? [{ kind: 'similar', option: similarOption } as const] : []),
    ...(canCreate ? [{ kind: 'create', input: createdText } as const] : []),
  ]
  const boundedActiveIndex = activeIndex < items.length ? activeIndex : -1
  const optionId = (index: number) => `${listboxId}-option-${index}`

  const closeList = () => {
    setIsOpen(false)
    setQuery(null)
    setActiveIndex(-1)
  }

  const selectValue = (value: string) => {
    if (isMultiple) {
      const next = selectedValues.includes(value)
        ? selectedValues.filter((existing) => existing !== value)
        : [...selectedValues, value]
      updateValues(next)
      setQuery(null)
      setActiveIndex(-1)
    } else {
      updateValues([value])
      closeList()
    }
  }

  const commit = (item: ListItem) => {
    if (item.kind === 'create') {
      const created = onCreate?.(item.input)
      if (typeof created === 'string' && created !== '') {
        setCreatedOptions((current) => [...current, { value: created, label: created }])
        selectValue(created)
      } else {
        setQuery(null)
        setActiveIndex(-1)
      }
      return
    }
    selectValue(item.option.value)
  }

  const moveActive = (delta: 1 | -1) => {
    if (items.length === 0) return
    setIsOpen(true)
    setActiveIndex((current) => {
      if (current === -1) return delta === 1 ? 0 : items.length - 1
      return (current + delta + items.length) % items.length
    })
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        moveActive(1)
        break
      case 'ArrowUp':
        event.preventDefault()
        moveActive(-1)
        break
      case 'Home':
        if (isOpen && items.length > 0) {
          event.preventDefault()
          setActiveIndex(0)
        }
        break
      case 'End':
        if (isOpen && items.length > 0) {
          event.preventDefault()
          setActiveIndex(items.length - 1)
        }
        break
      case 'Enter': {
        const activeItem = isOpen ? items[boundedActiveIndex] : undefined
        if (activeItem) {
          event.preventDefault()
          commit(activeItem)
        }
        break
      }
      case 'Escape':
        if (isOpen) {
          event.preventDefault()
          closeList()
        }
        break
      case 'Backspace':
        if (isMultiple && typedText === '' && selectedValues.length > 0) {
          updateValues(selectedValues.slice(0, -1))
        }
        break
    }
  }

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setQuery(event.target.value)
    setIsOpen(true)
    setActiveIndex(event.target.value.trim() === '' ? -1 : 0)
  }

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) closeList()
  }

  const renderItem = (item: ListItem, index: number): ReactNode => {
    const isActive = index === boundedActiveIndex
    const isSelected = item.kind === 'option' && selectedValues.includes(item.option.value)
    const itemClassName = cn(
      comboboxVariants().option(),
      isActive && 'bg-primary-400/15',
      isSelected && 'font-medium'
    )
    const sharedProps = {
      id: optionId(index),
      role: 'option',
      'aria-selected': isSelected,
      className: itemClassName,
      // Keep the focus in the input: clicking an option must not blur it.
      onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault(),
      onClick: () => commit(item),
      onMouseMove: () => setActiveIndex(index),
    }
    if (item.kind === 'create') {
      return (
        <li key="create" {...sharedProps}>
          {renderText(createLabel, 'input', item.input)}
        </li>
      )
    }
    if (item.kind === 'similar') {
      return (
        <li key="similar" {...sharedProps}>
          {renderText(similarLabel, 'suggestion', item.option.label)}
        </li>
      )
    }
    return (
      <li key={item.option.value} {...sharedProps}>
        <span className="flex min-w-0 flex-col">
          <span className="truncate">{item.option.label}</span>
          {item.option.description ? (
            <span className="truncate text-xs text-foreground-muted">
              {item.option.description}
            </span>
          ) : null}
        </span>
        {item.option.count === undefined ? null : (
          <span className="text-xs text-foreground-muted">{item.option.count}</span>
        )}
      </li>
    )
  }

  const slots = comboboxVariants({ state, size, disabled })
  const showPanel = isOpen && !disabled

  return (
    // The wrapper only anchors the absolutely positioned list and catches focus leaving the widget.
    <div className="relative" onBlur={handleBlur}>
      <div className={cn(slots.control(), className)}>
        {isMultiple
          ? selectedValues.map((value) => {
              const label = labelOf(value)
              return (
                <Badge
                  key={value}
                  variant="solid"
                  onRemove={disabled ? undefined : () => selectValue(value)}
                  removeLabel={String(renderText(removeLabel, 'label', label))}
                >
                  {label}
                </Badge>
              )
            })
          : null}
        <input
          ref={ref}
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={showPanel}
          aria-controls={listboxId}
          aria-activedescendant={
            showPanel && boundedActiveIndex >= 0 ? optionId(boundedActiveIndex) : undefined
          }
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          aria-describedby={props['aria-describedby']}
          aria-invalid={props['aria-invalid']}
          className={slots.input()}
          placeholder={isMultiple && selectedValues.length > 0 ? undefined : placeholder}
          disabled={disabled}
          value={displayedText}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onClick={() => setIsOpen(true)}
          onFocus={() => setIsOpen(true)}
        />
      </div>
      {name
        ? selectedValues.map((value) => (
            <input key={value} type="hidden" name={name} value={value} />
          ))
        : null}
      {showPanel ? (
        <div className={slots.panel()}>
          {items.length > 0 ? (
            <ul
              id={listboxId}
              role="listbox"
              aria-multiselectable={isMultiple || undefined}
              aria-label={props['aria-label']}
              aria-labelledby={props['aria-labelledby']}
              className="flex flex-col gap-0.5"
            >
              {items.map(renderItem)}
            </ul>
          ) : (
            <p id={listboxId} role="status" className={slots.message()}>
              {emptyText}
            </p>
          )}
        </div>
      ) : null}
    </div>
  )
})
