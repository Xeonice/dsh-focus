import type { Meta, StoryObj } from '@storybook/react-vite'
import { Layout } from '../../src/system'
import { guidance } from '../guidance'

/** 定义顶栏、侧栏、内容与底部区的相对位置。 */
const meta = {
  id: 'kijun-layout',
  title: '布局/Layout 布局',
  component: Layout,
  tags: ['autodocs'],
  parameters: guidance('Layout'),
  args: {
    header: <strong>Kijun / 运营中心</strong>,
    sidebar: '资源目录',
    sidebarWidth: 140,
    children: '模型路由与流量分配',
  },
} satisfies Meta<typeof Layout>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = { name: '基本用法' }
export const Alternative: Story = { name: '无侧栏', args: { sidebar: null, footer: '最近更新于 10:15' } }
