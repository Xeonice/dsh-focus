import type { Meta, StoryObj } from '@storybook/react-vite'
import { VirtualList } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 只渲染视口及前后缓冲内的定高记录。 */
const meta = {
  id: 'focus-virtuallist',
  title: '数据展示/VirtualList 虚拟列表',
  component: VirtualList,
  tags: ['autodocs'],
  parameters: guidance('VirtualList'),
  args: {
    label: '构建日志',
    height: 180,
    rowHeight: 36,
    items: Array.from({ length: 1000 }, (_, i) => ({
      id: 'log-' + i,
      text: 'worker-' + ((i % 8) + 1) + ' · 任务 ' + (i + 1) + ' 已完成',
    })),
  },
} satisfies Meta<typeof VirtualList>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    const view = canvas.getByRole('region')
    await expect(canvas.getAllByRole('listitem').length).toBeLessThan(20)
    view.scrollTop = view.scrollHeight
    await expect(await canvas.findByText(/任务 1000 已完成/)).toBeVisible()
    view.scrollTop = 0
  },
}
export const Alternative: Story = {
  name: '短列表',
  args: { items: [{ id: 'start', text: '工作区已启动' }], height: 72 },
}
