import type { Meta, StoryObj } from '@storybook/react-vite'
import { Watermark, Card } from '../../src/system'
import { guidance } from '../guidance'

/** 为预览内容提供低干扰的来源或保密级别标记。 */
const meta = {
  id: 'kijun-watermark',
  title: '反馈/Watermark 水印',
  component: Watermark,
  tags: ['autodocs'],
  parameters: guidance('Watermark'),
  args: {
    text: '内部预览',
    children: <Card title="内部预览 · 变更说明">本次预览仅供项目成员核对，不包含密钥和用户数据。</Card>,
  },
} satisfies Meta<typeof Watermark>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = { name: '基本用法' }
export const Alternative: Story = { name: '水平标记', args: { angle: 0, text: '仅限内部' } }
