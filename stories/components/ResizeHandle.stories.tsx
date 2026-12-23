import type { Meta, StoryObj } from '@storybook/react-vite'
import { ResizeHandle } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fn } from 'storybook/test'
import { useState, useId, useLayoutEffect } from 'react'

/** 在不更改页面上下文的情况下调整相邻区域宽度。 */
const meta = {
  id: 'kijun-resizehandle',
  title: 'Kijun 专用/ResizeHandle 宽度调节柄',
  component: ResizeHandle,
  tags: ['autodocs'],
  parameters: guidance('ResizeHandle'),
  args: { label: '侧栏宽度', value: 132, defaultValue: 132, min: 80, max: 180, onChange: fn() },
  render: (args) => {
    const [width, set] = useState(args.value)
    const id = useId()
    useLayoutEffect(() => set(args.value), [args.value])
    return (
      <div style={{ display: 'flex', maxWidth: '100%', width: 380, minHeight: 100 }}>
        <div
          id={id}
          style={{
            width: width + (args.unit ?? 'px'),
            flexShrink: 0,
            background: 'var(--ah-bg-subtle)',
            padding: 'var(--ah-space-8)',
            boxSizing: 'border-box',
          }}
        >
          队列
          <br />
          {width}
          {args.unit ?? 'px'}
        </div>
        <ResizeHandle
          {...args}
          controls={id}
          value={width}
          onChange={(v) => {
            set(v)
            args.onChange(v)
          }}
        />
        <div style={{ flex: 1, padding: 'var(--ah-space-8)' }}>详情</div>
      </div>
    )
  },
} satisfies Meta<typeof ResizeHandle>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '固定像素与复位',
  play: async ({ canvas, userEvent }) => {
    const bar = canvas.getByRole('separator')
    bar.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(bar).toHaveAttribute('aria-valuetext', '140px')
    await userEvent.keyboard('{Enter}')
    await expect(bar).toHaveAttribute('aria-valuenow', '132')
  },
}
export const Bounds: Story = {
  name: '限制可拖动范围',
  args: { min: 20, max: 65, unit: '%', step: 5, defaultValue: 40, value: 40 },
  play: async ({ canvas, userEvent }) => {
    const bar = canvas.getByRole('separator')
    bar.focus()
    await userEvent.keyboard('{End}{ArrowRight}')
    await expect(bar).toHaveAttribute('aria-valuetext', '65%')
    await userEvent.keyboard('{Home}{ArrowLeft}')
    await expect(bar).toHaveAttribute('aria-valuetext', '20%')
  },
}
