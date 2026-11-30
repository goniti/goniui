import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Combobox, type ComboboxOption } from '../Combobox'

const OPTIONS: ComboboxOption[] = [
  { value: 'casual', label: 'Casual', description: 'Everyday wear', count: 12 },
  { value: 'formal', label: 'Formal', count: 4 },
  { value: 'sport', label: 'Sport' },
]

function getInput() {
  return screen.getByRole('combobox', { name: 'Tag' })
}

function type(text: string) {
  fireEvent.change(getInput(), { target: { value: text } })
}

describe('Combobox', () => {
  it('exposes the ARIA combobox pattern', () => {
    render(<Combobox aria-label="Tag" options={OPTIONS} />)
    const input = getInput()
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input.getAttribute('aria-autocomplete')).toBe('list')

    fireEvent.focus(input)
    expect(input.getAttribute('aria-expanded')).toBe('true')
    const listbox = screen.getByRole('listbox', { name: 'Tag' })
    expect(input.getAttribute('aria-controls')).toBe(listbox.id)
    expect(screen.getAllByRole('option')).toHaveLength(3)

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    const [firstOption] = screen.getAllByRole('option')
    expect(input.getAttribute('aria-activedescendant')).toBe(firstOption.id)
  })

  it('filters options as the user types and shows the empty state', () => {
    render(<Combobox aria-label="Tag" options={OPTIONS} emptyText="Nothing here" />)
    type('for')
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Formal4'])
    type('zzz')
    expect(screen.queryByRole('option')).toBeNull()
    expect(screen.getByText('Nothing here')).not.toBeNull()
  })

  it('navigates with arrows, Home and End and selects with Enter (single)', () => {
    const onValueChange = vi.fn()
    render(<Combobox aria-label="Tag" options={OPTIONS} onValueChange={onValueChange} />)
    const input = getInput()
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(screen.getAllByRole('option')[1].getAttribute('aria-selected')).toBe('false')
    fireEvent.keyDown(input, { key: 'End' })
    fireEvent.keyDown(input, { key: 'Home' })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onValueChange).toHaveBeenCalledWith('sport')
    expect(screen.queryByRole('listbox')).toBeNull()
    expect((input as HTMLInputElement).value).toBe('Sport')
  })

  it('closes on Escape', () => {
    render(<Combobox aria-label="Tag" options={OPTIONS} />)
    fireEvent.focus(getInput())
    fireEvent.keyDown(getInput(), { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(getInput().getAttribute('aria-expanded')).toBe('false')
  })

  it('selects several values as chips and removes them', () => {
    const onValueChange = vi.fn()
    render(<Combobox multiple aria-label="Tag" options={OPTIONS} onValueChange={onValueChange} />)
    fireEvent.focus(getInput())
    fireEvent.click(screen.getByRole('option', { name: /Casual/ }))
    fireEvent.click(screen.getByRole('option', { name: /Sport/ }))
    expect(onValueChange).toHaveBeenLastCalledWith(['casual', 'sport'])
    expect(screen.getByRole('listbox').getAttribute('aria-multiselectable')).toBe('true')
    expect(screen.getByRole('option', { name: /Casual/ }).getAttribute('aria-selected')).toBe(
      'true'
    )

    fireEvent.click(screen.getByRole('button', { name: 'Remove Casual' }))
    expect(onValueChange).toHaveBeenLastCalledWith(['sport'])
  })

  it('removes the last chip with Backspace on an empty input', () => {
    const onValueChange = vi.fn()
    render(
      <Combobox
        multiple
        aria-label="Tag"
        options={OPTIONS}
        defaultValue={['casual', 'formal']}
        onValueChange={onValueChange}
      />
    )
    fireEvent.keyDown(getInput(), { key: 'Backspace' })
    expect(onValueChange).toHaveBeenCalledWith(['casual'])
    expect(screen.queryByText('Formal')).toBeNull()
  })

  it('does not remove a chip on Backspace while text is typed', () => {
    const onValueChange = vi.fn()
    render(
      <Combobox
        multiple
        aria-label="Tag"
        options={OPTIONS}
        defaultValue={['casual']}
        onValueChange={onValueChange}
      />
    )
    type('x')
    fireEvent.keyDown(getInput(), { key: 'Backspace' })
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('works controlled', () => {
    function Controlled() {
      const [value, setValue] = useState<string[]>(['formal'])
      return (
        <>
          <Combobox
            multiple
            aria-label="Tag"
            options={OPTIONS}
            value={value}
            onValueChange={setValue}
          />
          <output>{value.join(',')}</output>
        </>
      )
    }
    render(<Controlled />)
    fireEvent.focus(getInput())
    fireEvent.click(screen.getByRole('option', { name: /Sport/ }))
    expect(screen.getByRole('status').textContent).toBe('formal,sport')
  })

  it('creates a normalized value', () => {
    const onCreate = vi.fn((input: string) => input)
    const onValueChange = vi.fn()
    render(
      <Combobox
        multiple
        aria-label="Tag"
        options={OPTIONS}
        onCreate={onCreate}
        normalizeCreate={(input) => input.toLowerCase().replace(/\s+/g, '-')}
        onValueChange={onValueChange}
      />
    )
    type('Dark Mode')
    const createOption = screen.getByRole('option', { name: 'Create "dark-mode"' })
    fireEvent.click(createOption)
    expect(onCreate).toHaveBeenCalledWith('dark-mode')
    expect(onValueChange).toHaveBeenCalledWith(['dark-mode'])
    expect(screen.getByRole('button', { name: 'Remove dark-mode' })).not.toBeNull()
  })

  it('creates with Enter and supports a custom create label', () => {
    const onCreate = vi.fn((input: string) => input)
    render(
      <Combobox
        aria-label="Tag"
        options={OPTIONS}
        onCreate={onCreate}
        createLabel={(input) => `Add ${input}`}
      />
    )
    type('vintage')
    fireEvent.keyDown(getInput(), { key: 'Enter' })
    expect(onCreate).toHaveBeenCalledWith('vintage')
  })

  it('does not offer to create an exact match', () => {
    render(<Combobox aria-label="Tag" options={OPTIONS} onCreate={(input) => input} />)
    type('casual')
    expect(screen.queryByRole('option', { name: /Create/ })).toBeNull()
  })

  it('suggests a similar option above the create row', () => {
    const onValueChange = vi.fn()
    const onCreate = vi.fn((input: string) => input)
    render(
      <Combobox
        aria-label="Tag"
        options={OPTIONS}
        onCreate={onCreate}
        suggestSimilar
        onValueChange={onValueChange}
      />
    )
    type('casuel')
    const labels = screen.getAllByRole('option').map((option) => option.textContent)
    expect(labels).toEqual(['Did you mean "Casual"?', 'Create "casuel"'])
    fireEvent.click(screen.getByRole('option', { name: 'Did you mean "Casual"?' }))
    expect(onValueChange).toHaveBeenCalledWith('casual')
    expect(onCreate).not.toHaveBeenCalled()
  })

  it('does not suggest anything when suggestSimilar is off or the text is far', () => {
    const { rerender } = render(
      <Combobox aria-label="Tag" options={OPTIONS} onCreate={(input) => input} />
    )
    type('casuel')
    expect(screen.queryByText(/Did you mean/)).toBeNull()
    rerender(
      <Combobox aria-label="Tag" options={OPTIONS} onCreate={(input) => input} suggestSimilar />
    )
    type('zebra')
    expect(screen.queryByText(/Did you mean/)).toBeNull()
  })

  it('is disabled and invalid like Input', () => {
    render(<Combobox aria-label="Tag" options={OPTIONS} disabled aria-invalid state="error" />)
    expect((getInput() as HTMLInputElement).disabled).toBe(true)
    expect(getInput().getAttribute('aria-invalid')).toBe('true')
    fireEvent.focus(getInput())
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('submits selected values through hidden inputs', () => {
    const { container } = render(
      <Combobox
        multiple
        aria-label="Tag"
        name="tags"
        options={OPTIONS}
        defaultValue={['casual', 'sport']}
      />
    )
    const hidden = container.querySelectorAll('input[type="hidden"][name="tags"]')
    expect(Array.from(hidden).map((input) => (input as HTMLInputElement).value)).toEqual([
      'casual',
      'sport',
    ])
  })
})
