import type { Meta, StoryObj } from '@storybook/react-vite'
import { Spin } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在无法计算完成比例时说明当前等待的动作。 */
const meta = {
  id: 'kijun-spin',
  title: '反馈/Spin 加载中',
  component: Spin,
  tags: ['autodocs'],
  parameters: guidance('Spin'),
  args: { label: '正在读取变更记录', active: true, children: '已加载 18 条记录。' },
} satisfies Meta<typeof Spin>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('正在读取变更记录')
  },
}
export const Alternative: Story = { name: '加载完成', args: { active: false } }
