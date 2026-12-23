import type { Meta, StoryObj } from '@storybook/react-vite'
import { Popover } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 按需查看与当前对象相关的补充信息。 */
const meta = {
  id: 'focus-popover',
  title: '数据展示/Popover 气泡卡片',
  component: Popover,
  tags: ['autodocs'],
  parameters: guidance('Popover'),
  args: { label: '查看运行环境', title: '预发布环境', children: '使用隔离数据，生产写入已关闭。' },
} satisfies Meta<typeof Popover>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'))
    await expect(canvas.getByRole('region')).toHaveTextContent('预发布环境')
    await userEvent.tab()
    await expect(canvas.getByRole('region')).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await expect(canvas.queryByRole('region')).toBeNull()
    await expect(canvas.getByRole('button')).toHaveFocus()
  },
}
export const Alternative: Story = {
  name: '属性摘要',
  args: { title: '资源限制', children: '4 vCPU · 8 GiB 内存' },
}
