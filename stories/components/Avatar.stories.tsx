import type { Meta, StoryObj } from '@storybook/react-vite'
import { Avatar } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 用稳定的视觉标记辨认操作者或团队。 */
const meta = {
  id: 'kijun-avatar',
  title: '数据展示/Avatar 头像',
  component: Avatar,
  tags: ['autodocs'],
  parameters: guidance('Avatar'),
  args: { name: '周知遥', size: 40 },
} satisfies Meta<typeof Avatar>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: '周知遥' })).toHaveTextContent('周知')
  },
}
export const Alternative: Story = { name: '团队缩写', args: { name: 'Orbit Labs', square: true } }
