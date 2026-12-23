import type { Meta, StoryObj } from '@storybook/react-vite'
import { Form, InputNumber } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'
import { useState } from 'react'
/** 组织带有字段校验、结果回执的单次提交。 */
const meta = {
  id: 'kijun-form',
  title: '数据录入/Form 表单',
  component: Form,
  tags: ['autodocs'],
  parameters: guidance('Form'),
  args: {
    label: '编辑并发策略',
    children: <InputNumber name="limit" label="并发上限" min={1} max={16} defaultValue={4} required />,
    submitLabel: '保存草稿',
    loading: false,
  },
  render: (args) => {
    const [result, set] = useState('')
    return (
      <div onInput={() => set('')}>
        <Form {...args} onSubmit={(data) => set('已保存并发上限 ' + data.get('limit'))} />
        <div role="status">{result}</div>
      </div>
    )
  },
} satisfies Meta<typeof Form>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '保存草稿' }))
    await expect(canvas.getByText('已保存并发上限 4')).toBeVisible()
    await userEvent.clear(canvas.getByRole('spinbutton'))
    await expect(canvas.getByRole('status')).toBeEmptyDOMElement()
    await userEvent.type(canvas.getByRole('spinbutton'), '4')
  },
}
export const Alternative: Story = { name: '正在保存', args: { loading: true } }

export const SubmitDisabled: Story = {
  name: '保留可编辑字段，暂不提交',
  args: { submitDisabled: true },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('button', { name: '保存草稿' })).toBeDisabled()
    const input = canvas.getByRole('spinbutton')
    await userEvent.clear(input)
    await userEvent.type(input, '7{Enter}')
    await expect(input).toHaveValue(7)
    await expect(canvas.getByRole('status')).toBeEmptyDOMElement()
  },
}
