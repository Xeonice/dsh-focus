import type { Meta, StoryObj } from '@storybook/react-vite'
import { InputNumber } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fireEvent } from 'storybook/test'
import { useState } from 'react'

/** 编辑预算、权重或并发上限等可以计算的量。 */
const meta = {
  id: 'kijun-inputnumber',
  title: '数据录入/InputNumber 数字输入框',
  component: InputNumber,
  tags: ['autodocs'],
  parameters: guidance('InputNumber'),
  args: {
    label: '并发上限（个）',
    defaultValue: 4,
    min: 1,
    max: 16,
    step: 1,
    hint: '可选 1 至 16 个并行任务。',
  },
} satisfies Meta<typeof InputNumber>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('spinbutton')
    await userEvent.clear(input)
    await userEvent.type(input, '5')
    await expect(input).toHaveValue(5)
    await userEvent.clear(input)
    await userEvent.type(input, '4')
  },
}
export const Alternative: Story = {
  name: '超出配额',
  args: { defaultValue: 18, error: '请输入 1 到 16 之间的整数。' },
  parameters: { controls: { disable: true } },
  render: (args) => {
    const [value, setValue] = useState<number | null>(args.defaultValue ?? null)
    const invalid =
      value !== null &&
      ((args.min !== undefined && value < args.min) ||
        (args.max !== undefined && value > args.max) ||
        !Number.isInteger(value))
    return <InputNumber {...args} error={invalid ? args.error : undefined} onChange={setValue} />
  },
  play: async ({ canvas, args }) => {
    const field = canvas.getByLabelText(args.label)
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await fireEvent.change(field, { target: { value: '6' } })
    await expect(field).toBeValid()
    await expect(canvas.queryByRole('alert')).toBeNull()
    await fireEvent.change(field, { target: { value: '18' } })
    await expect(field).toHaveAttribute('aria-invalid', 'true')
  },
}
