import type { Meta, StoryObj } from '@storybook/react-vite'
import { Steps } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 说明多步配置的完成进度和剩余操作。 */
const meta = {
  id: 'kijun-steps',
  title: '导航/Steps 步骤条',
  component: Steps,
  tags: ['autodocs'],
  parameters: guidance('Steps'),
  args: { items: ['基本信息', '分流规则', '确认发布'], current: 1, error: false },
} satisfies Meta<typeof Steps>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step')
  },
}
export const Alternative: Story = { name: '当前步骤错误', args: { error: true } }
