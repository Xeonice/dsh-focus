import type { Meta, StoryObj } from '@storybook/react-vite'
import { Card, Tag } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 把同一对象的标题、关键信息与动作组织在一起。 */
const meta = {
  id: 'focus-card',
  title: '数据展示/Card 卡片',
  component: Card,
  tags: ['autodocs'],
  parameters: guidance('Card'),
  args: {
    title: 'payments-api',
    extra: <Tag>生产</Tag>,
    children: '最近一次部署已完成，全部检查通过。',
    compact: false,
  },
} satisfies Meta<typeof Card>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByText('生产')).toBeVisible()
  },
}
export const Alternative: Story = { name: '紧凑布局', args: { compact: true, footer: '更新于 10:24' } }
