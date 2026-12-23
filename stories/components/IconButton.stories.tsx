import type { Meta, StoryObj } from '@storybook/react-vite'
import { Icon, IconButton, Dialog, Field } from '../../src/system'
import { guidance } from '../guidance'
import { useState, useRef } from 'react'
import { expect } from 'storybook/test'

/** 为高频、有通用图形含义的操作节省空间。 */
const meta = {
  id: 'kijun-iconbutton',
  title: 'Kijun 专用/IconButton 图标按钮',
  component: IconButton,
  tags: ['autodocs'],
  parameters: guidance('IconButton'),
  args: {
    label: '搜索任务',
    children: <Icon name="Search" size={17} />,
    variant: 'quiet',
    size: 'md',
    type: 'button',
    loading: false,
    disabled: false,
  },
  argTypes: { children: { control: false }, 'aria-pressed': { control: false } },
} satisfies Meta<typeof IconButton>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '带可访问名称',
  render: (args) => {
    const [open, show] = useState(false)
    const [search, set] = useState('')
    const input = useRef<HTMLInputElement>(null)
    const matches = ['修复支付回调', '优化控制台首屏', '导出评测结果'].filter((title) =>
      title.includes(search.trim()),
    )
    return (
      <>
        <IconButton {...args} onClick={() => show(true)} aria-haspopup="dialog" />
        <Dialog
          open={open}
          onClose={() => {
            show(false)
            set('')
          }}
          initialFocus={input}
          title={args.label}
        >
          <Field
            ref={input}
            type="search"
            label="任务名称"
            value={search}
            onChange={(e) => set(e.target.value)}
          />
          <div role="status">{matches.length ? matches.join(' · ') : '没有匹配的任务，请修改关键词。'}</div>
        </Dialog>
      </>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: '搜索任务' })
    await userEvent.click(trigger)
    const box = canvas.getByRole('searchbox')
    await expect(box).toHaveFocus()
    await userEvent.type(box, '支付')
    await expect(canvas.getByRole('status')).toHaveTextContent('修复支付回调')
    await expect(canvas.getByRole('status')).not.toHaveTextContent('首屏')
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveFocus()
  },
}
export const Toggle: Story = {
  name: '双态操作',
  parameters: { controls: { disable: true } },
  args: { label: '接收通知', children: <Icon name="Bell" size={16} /> },
  render: (args) => {
    const [on, set] = useState(false)
    return (
      <IconButton
        {...args}
        variant={on ? 'primary' : 'secondary'}
        aria-pressed={on}
        onClick={() => set(!on)}
      />
    )
  },
  play: async ({ canvas, userEvent }) => {
    const b = canvas.getByRole('button', { name: '接收通知' })
    await userEvent.click(b)
    await expect(b).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(b)
    await expect(b).toHaveAttribute('aria-pressed', 'false')
  },
}
export const Disabled: Story = {
  name: '不可用',
  argTypes: { disabled: { control: false } },
  args: { label: '关闭详情', disabled: true, children: <Icon name="X" size={16} /> },
}
