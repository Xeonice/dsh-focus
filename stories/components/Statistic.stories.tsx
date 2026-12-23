import type { Meta, StoryObj } from '@storybook/react-vite'
import { Statistic } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 突出一项有明确统计口径的关键数值。 */
const meta = {
  id: 'focus-statistic',
  title: '数据展示/Statistic 统计数值',
  component: Statistic,
  tags: ['autodocs'],
  parameters: guidance('Statistic'),
  args: { label: '已结算运行', value: 2568, suffix: '次', hint: '过去 24 小时' },
} satisfies Meta<typeof Statistic>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByText('2,568')).toBeVisible()
  },
}
export const Alternative: Story = { name: '尚未结算', args: { value: null, hint: '数据将在下一个整点更新' } }
