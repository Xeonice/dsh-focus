import type { Meta, StoryObj } from '@storybook/react-vite'
import { AccountMenu } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'
import { useState } from 'react'
const meta = {
  id: 'kijun-accountmenu',
  title: 'Kijun 专用/AccountMenu 账户菜单',
  component: AccountMenu,
  tags: ['autodocs'],
  parameters: guidance('AccountMenu'),
  args: { name: '林宁', role: '管理员', initials: 'LN' },
} satisfies Meta<typeof AccountMenu>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '切换身份',
  render: (args) => {
    const [active, select] = useState('admin')
    const viewer = active === 'viewer'
    return (
      <AccountMenu
        name={viewer ? '何雪' : args.name}
        role={viewer ? '观察者' : args.role}
        initials={viewer ? 'HX' : args.initials}
        value={active}
        items={[
          { value: 'admin', label: '林宁', hint: '管理员' },
          { value: 'viewer', label: '何雪', hint: '观察者' },
        ]}
        onSelect={select}
      />
    )
  },
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: /林宁/ })
    await expect(trigger).not.toHaveTextContent('管理员')
    await expect(trigger.getBoundingClientRect().width).toBe(32)
    trigger.focus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('menuitemradio', { name: /林宁/ })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await expect(trigger).toHaveAccessibleName(/何雪/)
    await expect(trigger).toHaveFocus()
    await userEvent.keyboard('{Enter}{Escape}')
    await expect(trigger).toHaveFocus()
    await expect(canvas.queryByRole('menu')).toBeNull()
  },
}
export const Opened: Story = {
  name: '打开账户菜单',
  args: { description: '当前项目的访问身份' },
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: /账户菜单/ })
    await userEvent.click(trigger)
    await expect(canvas.getByRole('menu')).toBeVisible()
    await expect(canvas.getByText('林宁 · 管理员')).toBeVisible()
    await expect(canvas.getByRole('menuitem', { name: '关闭菜单' })).toHaveFocus()
  },
}
export const ReadOnly: Story = {
  name: '只读账户与长姓名',
  args: {
    name: '华东研发团队 · 平台运行支持小组',
    role: '观察者',
    description: '当前项目为只读模式',
    initials: '平',
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'))
    await expect(canvas.getByText('当前项目为只读模式')).toBeVisible()
    await userEvent.click(canvas.getByRole('menuitem', { name: '关闭菜单' }))
    await expect(canvas.getByRole('button')).toHaveFocus()
  },
}
