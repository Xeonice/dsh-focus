import type { Meta, StoryObj } from '@storybook/react-vite'
import { Divider } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 区分相邻内容组，保持阅读顺序。 */
const meta = {
  id: 'focus-divider',
  title: '布局/Divider 分割线',
  component: Divider,
  tags: ['autodocs'],
  parameters: guidance('Divider'),
  args: { children: '更多配置', dashed: false },
} satisfies Meta<typeof Divider>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('separator')).toHaveAttribute('aria-orientation', 'horizontal')
  },
}
export const Alternative: Story = { name: '次级分隔', args: { children: '', dashed: true } }
