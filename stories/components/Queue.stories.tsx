import type { Meta, StoryObj } from '@storybook/react-vite'
import { Queue } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fn, waitFor, within } from 'storybook/test'
import { useState, useLayoutEffect } from 'react'
import { inbox, sampleQueue } from '../fixtures'

/** 保留任务或资源列表，在当前上下文中连续检查对象。 */
const meta = {
  id: 'kijun-queue',
  title: 'Kijun 专用/Queue 对象队列',
  component: Queue,
  tags: ['autodocs'],
  parameters: guidance('Queue'),
  args: { label: '任务队列', value: 'pay', items: inbox, onChange: fn() },
  argTypes: { value: { control: 'inline-radio', options: ['pay', 'web', 'auth'] } },
  render: (args) => {
    const [current, set] = useState(args.value)
    useLayoutEffect(() => set(args.value), [args.value])
    return (
      <div style={sampleQueue}>
        <Queue
          {...args}
          value={current}
          onChange={(value) => {
            set(value)
            args.onChange(value)
          }}
        />
      </div>
    )
  },
} satisfies Meta<typeof Queue>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { name: '单选队列' }
export const Keyboard: Story = {
  argTypes: { value: { control: 'inline-radio', options: ['pay', 'auth'] } },
  name: '键盘与不可用项',
  args: { items: inbox.map((r) => ({ ...r, disabled: r.id === 'web' })) },
  play: async ({ canvas, userEvent }) => {
    const [first, second, last] = canvas.getAllByRole('button')
    await expect(second).toBeDisabled()
    first.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(last).toHaveFocus()
    await waitFor(() => expect(last).toHaveAttribute('aria-pressed', 'true'))
    await userEvent.keyboard('{Home}')
    await expect(first).toHaveFocus()
    await waitFor(() => expect(first).toHaveAttribute('aria-pressed', 'true'))
  },
}
export const LongName: Story = {
  name: '长标识换行',
  args: {
    items: [
      {
        ...inbox[0],
        title: '修复生产集群支付回调重复写入并重放受影响的订单同步任务',
        subtitle: 'payments-webhook-integration-service',
      },
      ...inbox.slice(1),
    ],
  },
  play: async ({ canvas }) => {
    const first = canvas.getAllByRole('button')[0]
    await expect(first).toHaveAccessibleName(/待审批/)
    const word = canvas.getByText('待审批')
    const range = word.ownerDocument.createRange()
    range.selectNodeContents(word)
    const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 0)
    await expect(rects.length).toBeGreaterThan(0)
    await expect(rects.every((rect) => Math.abs(rect.top - rects[0].top) < 1)).toBe(true)
    await expect(first.scrollWidth).toBeLessThanOrEqual(first.clientWidth + 1)
  },
}

export const Grouped: Story = {
  name: '分组与单键导航',
  args: {
    groups: [
      { id: 'pay', heading: <h3>待审批</h3> },
      { id: 'web', heading: <h3>运行中</h3> },
      { id: 'auth', heading: <h3>已完成</h3> },
    ],
    items: [...inbox].reverse().map((item) => ({ ...item, group: item.id })),
    shortcuts: true,
    statusPlacement: 'group',
  },
  play: async ({ canvas, userEvent }) => {
    const [first, second, last] = canvas.getAllByRole('button')
    await expect(first).toHaveAccessibleName(/待审批/)
    const heading = canvas.getByRole('heading', { name: '待审批' })
    await expect(getComputedStyle(heading).fontSize).toBe('12px')
    const title = within(first).getByText('修复支付回调的幂等性问题')
    await expect(
      Math.abs(heading.getBoundingClientRect().left - title.getBoundingClientRect().left),
    ).toBeLessThan(2)
    first.focus()
    await userEvent.keyboard('j')
    await expect(second).toHaveFocus()
    await expect(second).toHaveAttribute('aria-pressed', 'true')
    await userEvent.keyboard('{End}')
    await expect(last).toHaveFocus()
    await userEvent.keyboard('kk')
    await expect(first).toHaveFocus()
  },
}
