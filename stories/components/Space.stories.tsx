import type { Meta, StoryObj } from '@storybook/react-vite'
import { Space, Tag } from '../../src/system'
import { guidance } from '../guidance'

/** 为一组相邻操作或标签提供固定间距。 */
const meta = {
  id: 'focus-space',
  title: '布局/Space 间距',
  component: Space,
  tags: ['autodocs'],
  parameters: guidance('Space'),
  args: {
    children: (
      <>
        <Tag>编译</Tag>
        <Tag>运行测试</Tag>
        <Tag>预览</Tag>
      </>
    ),
    gap: 8,
    vertical: false,
  },
} satisfies Meta<typeof Space>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = { name: '基本用法' }
export const Alternative: Story = { name: '纵向分组', args: { vertical: true, gap: 16 } }
