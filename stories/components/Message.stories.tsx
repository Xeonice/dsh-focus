import type { Meta, StoryObj } from '@storybook/react-vite'
import { Message } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 把复制、保存等低风险动作的短反馈播报给用户。 */
const meta = {
  id: 'kijun-message',
  title: '反馈/Message 全局提示',
  component: Message,
  tags: ['autodocs'],
  parameters: guidance('Message'),
  args: { tone: 'success', children: '已复制章节链接' },
} satisfies Meta<typeof Message>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('已复制章节链接')
  },
}
export const Alternative: Story = {
  name: '错误反馈',
  args: { tone: 'error', children: '复制失败，请手动选择文本。' },
}
