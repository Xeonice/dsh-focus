import type { Meta, StoryObj } from '@storybook/react-vite'
import { Typography } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 用文档层级、字重与行高区分标题、正文和辅助信息。 */
const meta = {
  id: 'focus-typography',
  title: '通用/Typography 排版',
  component: Typography,
  tags: ['autodocs'],
  parameters: guidance('Typography'),
  args: { as: 'h3', children: '生产环境变更记录', tone: 'primary' },
} satisfies Meta<typeof Typography>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 3 })).toHaveTextContent('生产环境变更记录')
  },
}
export const Alternative: Story = {
  name: '辅助说明',
  args: { as: 'p', tone: 'secondary', children: '仅显示过去 24 小时内已提交的变更。' },
}
