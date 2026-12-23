import type { Meta, StoryObj } from '@storybook/react-vite'
import { Transfer } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 核对并调整两组资源之间的成员分配。 */
const meta = {
  id: 'kijun-transfer',
  title: '数据录入/Transfer 穿梭框',
  component: Transfer,
  tags: ['autodocs'],
  parameters: guidance('Transfer'),
  args: {
    label: '分配项目',
    items: [
      { value: 'pay', label: '支付服务' },
      { value: 'auth', label: '认证服务' },
      { value: 'ops', label: '管理后台', disabled: true },
    ],
    defaultValue: ['ops'],
  },
} satisfies Meta<typeof Transfer>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('checkbox', { name: '支付服务' }))
    await userEvent.click(canvas.getByRole('button', { name: '添加' }))
    await expect(canvas.getByRole('status')).toHaveTextContent('已添加 1 项')
    const pay = () => canvas.getByRole('checkbox', { name: '支付服务' })
    await expect(pay()).toHaveFocus()
    await userEvent.click(pay())
    await userEvent.click(canvas.getByRole('checkbox', { name: '认证服务' }))
    await userEvent.click(canvas.getByRole('button', { name: '添加' }))
    await expect(pay()).toBeChecked()
    await userEvent.click(canvas.getByRole('button', { name: '移除' }))
    await expect(pay()).toHaveFocus()
    await expect(pay()).not.toBeChecked()
  },
}
export const Alternative: Story = { name: '锁定分配', args: { disabled: true } }
