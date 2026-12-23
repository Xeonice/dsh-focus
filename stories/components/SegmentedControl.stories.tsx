import type { Meta, StoryObj } from '@storybook/react-vite'
import { SegmentedControl } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fn, waitFor } from 'storybook/test'
import { useState, useLayoutEffect } from 'react'
import { ranges } from '../fixtures'

/** 用紧邻的少量互斥选项切换周期或展示粒度。 */
const meta = {
  id: 'kijun-segmentedcontrol',
  title: '数据展示/SegmentedControl 分段选择',
  component: SegmentedControl,
  tags: ['autodocs'],
  parameters: guidance('SegmentedControl'),
  args: { label: '观察窗口', options: ranges, value: '1', onChange: fn() },
  argTypes: {
    name: { control: false },
    value: { control: 'radio', options: ['1', '6', '24'] },
    options: { control: false },
  },
  render: (args) => {
    const [current, set] = useState(args.value)
    useLayoutEffect(() => set(args.value), [args.value])
    return (
      <SegmentedControl
        {...args}
        value={current}
        onChange={(value) => {
          set(value)
          args.onChange(value)
        }}
      />
    )
  },
} satisfies Meta<typeof SegmentedControl>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '切换时段',
  play: async ({ canvas, userEvent }) => {
    const first = canvas.getByRole('radio', { name: '1 小时' })
    const second = canvas.getByRole('radio', { name: '6 小时' })
    first.focus()
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(second).toBeChecked())
    await userEvent.keyboard('{ArrowLeft}')
    await waitFor(() => expect(first).toBeChecked())
  },
}
export const Unavailable: Story = {
  argTypes: { value: { control: 'radio', options: ['1', '6'] } },
  name: '数据缺失',
  args: { options: ranges.map((x) => ({ ...x, disabled: x.value === '24' })) },
}
