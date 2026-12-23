import type { Meta, StoryObj } from '@storybook/react-vite'
import { Icon } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 用统一轮廓表达常用动作。 */
const meta = {
  id: 'focus-icon',
  title: '通用/Icon 图标',
  component: Icon,
  tags: ['autodocs'],
  parameters: guidance('Icon'),
  argTypes: {
    name: { options: [...Icon.names], control: 'select' },
    size: { control: { type: 'range', min: 12, max: 32, step: 1 } },
  },
  args: { name: 'FileText', size: 20, label: '运行日志' },
} satisfies Meta<typeof Icon>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: '运行日志' })).toBeVisible()
  },
}
export const Alternative: Story = {
  name: '小号搜索图标',
  args: { name: 'Search', size: 14, label: '搜索' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: '搜索' })).toHaveAttribute('data-ah-icon', 'Search')
  },
}
