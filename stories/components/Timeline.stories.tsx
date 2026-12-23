import type { Meta, StoryObj } from '@storybook/react-vite'
import { Timeline } from '../../src/system'
import { guidance } from '../guidance'
import { useState } from 'react'
import { expect } from 'storybook/test'

/** 按时间追溯执行和审批中的关键事实。 */
const meta = {
  id: 'kijun-timeline',
  title: '数据展示/Timeline 时间轴',
  component: Timeline,
  tags: ['autodocs'],
  parameters: guidance('Timeline'),
  args: {
    label: '部署记录',
    reverse: false,
    items: [
      { title: '创建预览', time: '10:04' },
      { title: '测试通过', time: '10:08', detail: '186 个用例' },
      { title: '等待审批', time: '10:09' },
    ],
  },
} satisfies Meta<typeof Timeline>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3)
  },
}
export const Alternative: Story = { name: '最新优先', args: { reverse: true } }

export const Events: Story = {
  name: '打开审计记录',
  args: {
    label: '最近活动',
    reverse: true,
    items: [
      { id: 'publish', title: '发布路由', time: '10:04', detail: '林一 · 70% → 85%' },
      { id: 'adjust', title: '调整权重', time: '10:08', detail: '陈宁 · 85% → 100%' },
    ],
  },
  render: (args) => {
    const [detail, setDetail] = useState('')
    return (
      <div style={{ width: 400, maxWidth: '100%' }}>
        <Timeline
          {...args}
          items={args.items.map((item) => ({
            ...item,
            detail: String(item.detail ?? ''),
            onSelect: () => setDetail(item.title + ' · ' + item.time + ' · ' + item.detail),
          }))}
        />
        <div role="status">{detail}</div>
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const [latest, earlier] = canvas.getAllByRole('button')
    await expect(latest).toHaveAccessibleName(/调整权重.*陈宁.*10:08/)
    latest.focus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('status')).toHaveTextContent('调整权重 · 10:08')
    await userEvent.click(earlier)
    await expect(canvas.getByRole('status')).toHaveTextContent('发布路由 · 10:04')
  },
}
