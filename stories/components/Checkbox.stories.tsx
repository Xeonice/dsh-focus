import { sampleStack } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Checkbox } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fn } from 'storybook/test'
import { useState, useLayoutEffect } from 'react'

/** 选择独立项目，或用半选态汇总列表选择范围。 */
const meta = {
  id: 'focus-checkbox',
  title: '数据录入/Checkbox 复选框',
  component: Checkbox,
  tags: ['autodocs'],
  parameters: guidance('Checkbox'),
  argTypes: { defaultChecked: { control: false }, checked: { control: false } },
  args: { label: '包含已完成的任务', disabled: false, mixed: false },
} satisfies Meta<typeof Checkbox>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '可多选',
  args: { checked: false, onChange: fn() },
  argTypes: { checked: { control: 'boolean' } },
  render: (args) => {
    const [active, setActive] = useState(!!args.checked)
    useLayoutEffect(() => setActive(!!args.checked), [args.checked])
    return (
      <Checkbox
        {...args}
        checked={active}
        onChange={(e) => {
          setActive(e.currentTarget.checked)
          args.onChange?.(e)
        }}
      />
    )
  },
}
export const Mixed: Story = {
  name: '当前页半选',
  parameters: { controls: { disable: true } },
  render: () => {
    const [values, change] = useState([true, false, false])
    return (
      <div style={sampleStack}>
        <Checkbox
          label="选择当前页"
          checked={values.every(Boolean)}
          mixed={values.some(Boolean) && !values.every(Boolean)}
          onChange={(e) => change(values.map(() => e.target.checked))}
        />
        {['auth-eval', 'console-review', 'payments-primary'].map((s, i) => (
          <Checkbox
            key={s}
            label={s}
            checked={values[i]}
            onChange={(e) => change(values.map((b, j) => (i === j ? e.target.checked : b)))}
          />
        ))}
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const all = canvas.getByRole('checkbox', { name: '选择当前页' })
    await expect(all).toBePartiallyChecked()
    await userEvent.click(all)
    for (const row of canvas.getAllByRole('checkbox')) await expect(row).toBeChecked()
    await userEvent.click(all)
    await userEvent.click(canvas.getByRole('checkbox', { name: 'auth-eval' }))
    await expect(all).toBePartiallyChecked()
  },
}
export const Disabled: Story = { name: '不可更改', args: { disabled: true, defaultChecked: true } }
