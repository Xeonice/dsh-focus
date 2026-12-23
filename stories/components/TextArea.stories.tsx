import type { Meta, StoryObj } from '@storybook/react-vite'
import { TextArea } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'
import { useState, useLayoutEffect } from 'react'

/** 输入任务目标、拒绝理由或变更说明。 */
const meta = {
  id: 'kijun-textarea',
  title: 'Kijun 专用/TextArea 多行输入',
  component: TextArea,
  tags: ['autodocs'],
  parameters: guidance('TextArea'),
  args: {
    label: '任务目标',
    maxLength: 80,
    rows: 3,
    showCount: true,
    value: '',
    hint: '说明范围和验收标准。',
  },
  render: (args) => {
    const [value, update] = useState(args.value)
    useLayoutEffect(() => update(args.value), [args.value])
    return (
      <div style={{ width: 360, maxWidth: '100%' }}>
        <TextArea
          {...args}
          value={value}
          error={String(value ?? '').trim().length < 3 ? args.error : undefined}
          onChange={(event) => update(event.currentTarget.value)}
        />
      </div>
    )
  },
} satisfies Meta<typeof TextArea>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '多行目标与计数',
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole('textbox', { name: '任务目标' })
    await userEvent.type(field, 'UI{Enter}QA')
    await expect(field).toHaveValue('UI\nQA')
    await expect(canvas.getByText('5 / 80')).toBeVisible()
  },
}
export const Error: Story = {
  name: '保留草稿与错误说明',
  args: { value: '修', error: '请至少填写三个字。' },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole('textbox')
    await expect(field).toHaveValue('修')
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field).toHaveAccessibleDescription(/请至少填写三个字/)
    await userEvent.type(field, '复回调')
    await expect(field).not.toHaveAttribute('aria-invalid', 'true')
    await expect(field).toHaveAccessibleDescription(/说明范围/)
    await expect(field).toHaveValue('修复回调')
  },
}
