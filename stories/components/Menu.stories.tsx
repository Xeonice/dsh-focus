import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { sampleStack } from '../fixtures'
import { Menu } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 为顶栏、侧栏和资源目录提供同一种链接导航。 */
const meta = {
  id: 'focus-menu',
  title: '导航/Menu 导航菜单',
  component: Menu,
  tags: ['autodocs'],
  parameters: guidance('Menu'),
  args: {
    label: '主导航',
    direction: 'row',
    items: [
      { href: '#home', label: '概览' },
      { href: '#tasks', label: '任务', current: true },
      { href: '#usage', label: '用量' },
    ],
  },
  render: (args) => {
    const [href, visit] = useState(args.items.find((item) => item.current)?.href ?? '#home')
    return (
      <div style={sampleStack}>
        <div onClick={(event) => event.preventDefault()}>
          <Menu
            {...args}
            items={args.items.map((item) => ({ ...item, current: item.href === href }))}
            onNavigate={visit}
          />
        </div>
        <div role="status">
          {href === '#home'
            ? '3 个项目 · 2 项待审批'
            : href === '#tasks'
              ? '修复支付回调 · 等待审批'
              : '过去 24 小时 · 18,240 Tokens'}
        </div>
      </div>
    )
  },
} satisfies Meta<typeof Menu>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('link', { name: '任务' })).toHaveAttribute('aria-current', 'location')
    await userEvent.click(canvas.getByRole('link', { name: '用量' }))
    await expect(canvas.getByRole('link', { name: '用量' })).toHaveAttribute('aria-current', 'location')
    await expect(canvas.getByRole('status')).toHaveTextContent('18,240 Tokens')
  },
}
export const Alternative: Story = {
  name: '垂直导航',
  args: { direction: 'column', arrowNavigation: true },
  play: async ({ canvas, userEvent }) => {
    const [home, tasks, usage] = canvas.getAllByRole('link')
    tasks.focus()
    await userEvent.keyboard('{End}')
    await expect(usage).toHaveFocus()
    await expect(tasks).toHaveAttribute('aria-current', 'page')
    await userEvent.keyboard('{Home}')
    await expect(home).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    await expect(usage).toHaveAttribute('aria-current', 'page')
  },
}
