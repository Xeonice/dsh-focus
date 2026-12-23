import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordList, Tag } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 顺序阅读少量带摘要或独立操作的资源。 */
const meta = {
  id: 'kijun-recordlist',
  title: '数据展示/RecordList 列表',
  component: RecordList,
  tags: ['autodocs'],
  parameters: guidance('RecordList'),
  args: {
    label: '构建记录',
    items: [
      { id: '716', title: 'payments-api', description: '构建完成 · 2 分钟前', action: <Tag>预览</Tag> },
      { id: '715', title: 'web-console', description: '已合并 · 12 分钟前' },
    ],
  },
} satisfies Meta<typeof RecordList>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2)
  },
}
export const Alternative: Story = { name: '暂无记录', args: { items: [] } }
