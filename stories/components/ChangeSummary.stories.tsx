import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChangeSummary } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

const meta = {
  id: 'kijun-changesummary',
  title: 'Kijun 专用/ChangeSummary 变更摘要',
  component: ChangeSummary,
  tags: ['autodocs'],
  parameters: guidance('ChangeSummary'),
  args: {
    caption: '配置变更',
    rows: [
      { label: '主集群权重', from: '85%', to: '70%' },
      { label: '备用集群权重', from: '15%', to: '30%' },
    ],
  },
} satisfies Meta<typeof ChangeSummary>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '核对字段',
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('rowheader')).toHaveLength(2)
    await expect(canvas.getByRole('table')).toHaveAccessibleName('配置变更')
  },
}
export const Values: Story = {
  name: '未设置、空串、零和布尔值',
  args: {
    rows: [
      { label: '备注', from: null, to: '' },
      { label: '重试次数', from: 1, to: 0 },
      { label: '自动重试', from: true, to: false },
    ],
  },
  play: async ({ canvas }) => {
    for (const value of ['未设置', '空字符串', '0', '否（false）']) {
      await expect(canvas.getByRole('cell', { name: value })).toBeVisible()
    }
  },
}
export const NoChanges: Story = { name: '无变更', args: { rows: [] } }
