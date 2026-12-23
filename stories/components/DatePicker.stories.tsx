import type { Meta, StoryObj } from '@storybook/react-vite'
import { DatePicker } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fireEvent } from 'storybook/test'
import { useState } from 'react'

/** 通过系统日历控件选择生效日期，提交 YYYY-MM-DD 格式。 */
const meta = {
  id: 'focus-datepicker',
  title: '数据录入/DatePicker 日期选择框',
  component: DatePicker,
  tags: ['autodocs'],
  parameters: guidance('DatePicker'),
  args: {
    label: '生效日期',
    defaultValue: '2026-12-23',
    min: '2026-12-01',
    max: '2026-12-31',
    hint: '使用项目所在时区的自然日',
  },
} satisfies Meta<typeof DatePicker>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('生效日期')).toHaveValue('2026-12-23')
  },
}
export const Alternative: Story = {
  name: '超出范围',
  args: { defaultValue: '2027-01-01', error: '请选择 12 月内的日期。' },
  parameters: { controls: { disable: true } },
  render: (args) => {
    const [value, setValue] = useState(args.defaultValue ?? '')
    const invalid =
      value !== '' &&
      ((args.min !== undefined && value < args.min) || (args.max !== undefined && value > args.max))
    return <DatePicker {...args} error={invalid ? args.error : undefined} onChange={setValue} />
  },
  play: async ({ canvas, args }) => {
    const field = canvas.getByLabelText(args.label)
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await fireEvent.change(field, { target: { value: '2026-12-18' } })
    await expect(field).toBeValid()
    await expect(canvas.queryByRole('alert')).toBeNull()
    await fireEvent.change(field, { target: { value: '2027-01-01' } })
    await expect(field).toHaveAttribute('aria-invalid', 'true')
  },
}
