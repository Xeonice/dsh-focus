import type { Meta, StoryObj } from '@storybook/react-vite'
import { Badge } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在入口旁提示尚未处理的对象数量。 */
const meta = {
  id: 'focus-badge',
  title: '数据展示/Badge 徽标数',
  component: Badge,
  tags: ['autodocs'],
  parameters: guidance('Badge'),
  args: { label: '待审批', count: 2, children: '待审批' },
} satisfies Meta<typeof Badge>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('2')
  },
}
export const Alternative: Story = { name: '超过上限', args: { count: 128 } }
