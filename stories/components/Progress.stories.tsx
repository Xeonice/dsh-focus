import type { Meta, StoryObj } from '@storybook/react-vite'
import { Progress } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在总量已知时表达当前完成比例。 */
const meta = {
  id: 'kijun-progress',
  title: '反馈/Progress 进度条',
  component: Progress,
  tags: ['autodocs'],
  parameters: guidance('Progress'),
  args: { label: '用例执行', value: 72, max: 120 },
} satisfies Meta<typeof Progress>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('progressbar')).toHaveAttribute('value', '72')
  },
}
export const Alternative: Story = { name: '已全部完成', args: { value: 120 } }
