import type { Meta, StoryObj } from '@storybook/react-vite'
import { SplitView } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'
import { useState } from 'react'
import { EmptyState, Queue, Status } from '../../src/system'
import { inbox, details } from '../fixtures'

/** 首页将一组对象与单个对象的检查面板并置。 */
const meta = {
  id: 'kijun-splitview',
  title: 'Kijun 专用/SplitView 队列与检查面板',
  component: SplitView,
  tags: ['autodocs'],
  parameters: guidance('SplitView'),
  args: { label: '选中任务', queue: null, children: null },
  argTypes: { queue: { control: false }, children: { control: false } },
  decorators: [
    (Story) => (
      <div style={{ width: '100%', maxWidth: 1050 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SplitView>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '队列联动详情',
  render: (args) => {
    const [id, set] = useState('pay')
    const row = inbox.find((item) => item.id === id)!
    return (
      <SplitView
        label={args.label}
        queue={<Queue label="任务队列" value={id} items={inbox} onChange={set} />}
      >
        <Status label={row.status} tone={row.tone ?? 'neutral'} />
        <h2>{row.title}</h2>
        <div>{row.subtitle}</div>
        <p>{details[id]}</p>
      </SplitView>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const region = canvas.getByRole('region', { name: '选中任务' })
    await userEvent.click(canvas.getByRole('button', { name: /优化控制台/ }))
    await expect(region).toHaveTextContent('渲染耗时')
    await userEvent.click(canvas.getByRole('button', { name: /支付回调/ }))
    await expect(region).toHaveTextContent('生产库索引')
  },
}
export const Empty: Story = {
  name: '无匹配',
  args: {
    queue: <EmptyState title="没有匹配的任务">请调整搜索条件。</EmptyState>,
    children: <EmptyState title="尚未选择任务" />,
  },
}
