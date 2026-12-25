import type { Meta, StoryObj } from '@storybook/react-vite'
import { PageHeader, Link, Status } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

const meta = {
  id: 'kijun-pageheader',
  title: 'Kijun 专用/PageHeader 页面标题',
  component: PageHeader,
  tags: ['autodocs'],
  parameters: guidance('PageHeader'),
  args: {
    title: '部署详情',
    back: ['返回部署记录', '#deployments'],
    tag: <Status label="检查中" tone="active" />,
    desc: '生产环境 · 发布版本 v2.1.3',
    tools: <Link href="#logs">查看日志</Link>,
  },
} satisfies Meta<typeof PageHeader>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '对象与返回路径',
  play: async ({ canvas, userEvent }) => {
    const title = canvas.getByRole('heading', { level: 1 })
    await expect(getComputedStyle(title).fontSize).toBe('23px')
    canvas.getByRole('link', { name: '返回部署记录' }).focus()
    await userEvent.tab()
    await expect(canvas.getByRole('link', { name: '查看日志' })).toHaveFocus()
  },
}
export const Narrow: Story = {
  name: '长名称和多个动作',
  args: {
    title: '数据平台华东区域生产部署记录',
    tools: (
      <>
        <Link href="#events">查看事件</Link>
        <Link href="#diff">比较变更</Link>
      </>
    ),
  },
  render: (args) => (
    <div style={{ width: 'min(100%, 320px)' }}>
      <PageHeader {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const h = canvas.getByRole('heading')
    await expect(h.clientWidth).toBeGreaterThan(135)
    await expect(h.scrollWidth).toBeLessThanOrEqual(h.clientWidth + 1)
  },
}
