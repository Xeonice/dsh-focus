import type { Meta, StoryObj } from '@storybook/react-vite'
import { DetailLayout, Link, EvidenceBlock, Menu } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

const meta = {
  id: 'kijun-detaillayout',
  title: 'Kijun 专用/DetailLayout 详情布局',
  component: DetailLayout,
  tags: ['autodocs'],
  parameters: guidance('DetailLayout'),
  args: {
    header: { title: '部署详情', back: ['返回记录', '#list'], desc: '生产环境 · payments-api' },
    context: (
      <Menu
        label="近期部署"
        items={[
          { label: '部署 408', href: '#408', current: true },
          { label: '部署 407', href: '#407' },
        ]}
      />
    ),
    children: <EvidenceBlock title="构建记录" text="发布前检查完成，等待确认。" />,
  },
} satisfies Meta<typeof DetailLayout>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '详情与上下文',
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(canvas.getByRole('link', { name: '返回记录' })).toHaveAttribute('href', '#list')
    const context = canvas.getByRole('navigation', { name: '近期部署' }).getBoundingClientRect()
    const layout = canvasElement.querySelector('[data-kijun-region="detail"]')!.getBoundingClientRect()
    const body = canvasElement.querySelector('[data-kijun-region="detailBody"]')!.getBoundingClientRect()
    await expect(context.left - layout.left).toBeGreaterThanOrEqual(12)
    await expect(body.left - context.right).toBeGreaterThanOrEqual(12)
  },
}
export const Narrow: Story = {
  name: '窄容器保留返回入口',
  render: (args) => (
    <div style={{ width: 'min(100%, 375px)' }}>
      <DetailLayout {...args}>
        <Link href="#source">查看原始记录</Link>
      </DetailLayout>
    </div>
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByRole('navigation', { name: '近期部署' })).toBeNull()
    canvas.getByRole('link', { name: '返回记录' }).focus()
    await userEvent.tab()
    await expect(canvas.getByRole('link', { name: '查看原始记录' })).toHaveFocus()
  },
}
