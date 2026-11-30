import type { Meta, StoryObj } from '@storybook/react-vite'
import { type ComponentType, useState } from 'react'

import { Combobox, type ComboboxOption, type ComboboxSingleProps } from './Combobox'

const TAGS: ComboboxOption[] = [
  { value: 'casual', label: 'Casual', description: 'Everyday wear', count: 12 },
  { value: 'formal', label: 'Formal', count: 4 },
  { value: 'sport', label: 'Sport', count: 7 },
  { value: 'dark-mode', label: 'Dark mode', count: 3 },
]

const LONG_LIST: ComboboxOption[] = Array.from({ length: 200 }, (_, index) => ({
  value: `option-${index + 1}`,
  label: `Option ${index + 1}`,
}))

const meta = {
  title: 'Molecules/Combobox',
  component: Combobox as ComponentType<ComboboxSingleProps>,
  args: { options: TAGS, 'aria-label': 'Tag', placeholder: 'Search a tag…' },
  argTypes: {
    state: { control: 'inline-radio', options: ['default', 'error'] },
    size: { control: 'inline-radio', options: ['sm', 'md'] },
  },
  decorators: [
    (Story) => (
      <div className="min-h-80 max-w-sm">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<ComboboxSingleProps>

export default meta
type Story = StoryObj<typeof meta>

export const Basic: Story = {}

export const Multiple: Story = {
  render: ({
    value: _value,
    defaultValue: _defaultValue,
    onValueChange: _onValueChange,
    ...args
  }) => <Combobox {...args} multiple defaultValue={['casual']} />,
}

export const CreatableWithSimilarityHint: Story = {
  render: ({
    value: _value,
    defaultValue: _defaultValue,
    onValueChange: _onValueChange,
    ...args
  }) => {
    function Example() {
      const [options, setOptions] = useState<ComboboxOption[]>(TAGS)
      return (
        <Combobox
          {...args}
          multiple
          options={options}
          suggestSimilar
          normalizeCreate={(input) => input.toLowerCase().replace(/\s+/g, '-')}
          onCreate={(input) => {
            setOptions((current) => [...current, { value: input, label: input }])
            return input
          }}
        />
      )
    }
    return <Example />
  },
}

export const Controlled: Story = {
  render: (args) => {
    function Example() {
      const [value, setValue] = useState('formal')
      return (
        <div className="flex flex-col gap-3">
          <Combobox {...args} value={value} onValueChange={setValue} />
          <p className="text-sm text-foreground-muted">Value: {value}</p>
        </div>
      )
    }
    return <Example />
  },
}

export const Disabled: Story = {
  args: { disabled: true },
  render: ({
    value: _value,
    defaultValue: _defaultValue,
    onValueChange: _onValueChange,
    ...args
  }) => <Combobox {...args} multiple defaultValue={['sport']} />,
}

export const Invalid: Story = { args: { state: 'error', 'aria-invalid': true } }

export const LongList: Story = { args: { options: LONG_LIST } }
