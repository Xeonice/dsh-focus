import type { Meta, StoryObj } from '@storybook/react-vite'
import { TimePicker } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fireEvent } from 'storybook/test'
import { useState } from 'react'

/** 通过系统时间控件选择每日执行时间，提交 HH:mm 格式。 */
const meta = {
  id: 'kijun-timepicker',
  title: '数据录入/TimePicker 时间选择框',
  component: TimePicker,
  tags: ['autodocs'],
  parameters: guidance('TimePicker'),
  args: {
    label: '每日执行时间',
    defaultValue: '09:30',
    min: '09:00',
    max: '18:00',
    hint: '北京时间 · UTC+8',
  },
} satisfies Meta<typeof TimePicker>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('每日执行时间')).toHaveValue('09:30')
  },
}
export const Alternative: Story = {
  name: '超出范围',
  args: { defaultValue: '22:00', error: '请选择 09:00 到 18:00 之间的时间。' },
  parameters: { controls: { disable: true } },
  render: (args) => {
    const [value, setValue] = useState(args.defaultValue ?? '')
    const invalid =
      value !== '' &&
      ((args.min !== undefined && value < args.min) || (args.max !== undefined && value > args.max))
    return <TimePicker {...args} error={invalid ? args.error : undefined} onChange={setValue} />
  },
  play: async ({ canvas, args }) => {
    const field = canvas.getByLabelText(args.label)
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await fireEvent.change(field, { target: { value: '12:45' } })
    await expect(field).toBeValid()
    await expect(canvas.queryByRole('alert')).toBeNull()
    await fireEvent.change(field, { target: { value: '22:00' } })
    await expect(field).toHaveAttribute('aria-invalid', 'true')
  },
}
