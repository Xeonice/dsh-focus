import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChartCursor } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fn } from 'storybook/test'
import { useState } from 'react'

/** 按时间或分桶核对一条序列的具体数值。 */
const meta = {
  id: 'focus-chartcursor',
  title: 'Focus 专用/ChartCursor 图表游标',
  component: ChartCursor,
  tags: ['autodocs'],
  parameters: guidance('ChartCursor'),
  args: {
    label: '每小时用量',
    scale: 'band',
    count: 6,
    index: 5,
    onInspect: fn(),
    children: null,
    valueText: '',
  },
  argTypes: {
    count: { control: false },
    valueText: { control: false },
    children: { control: false },
    onInspect: { control: false },
    index: { control: { type: 'range', min: 0, max: 5, step: 1 } },
  },
  render: (args) => {
    const values = [18, 32, 24, 40, 51, 36]
    const [active, select] = useState<number | null>(null)
    const at = active ?? Math.max(0, Math.min(values.length - 1, Math.round(args.index)))
    const reading = at + 9 + ' 时 · ' + values[at] + ' K Tokens'
    return (
      <div style={{ width: 340, maxWidth: '100%' }}>
        <strong>{reading}</strong>
        <ChartCursor
          {...args}
          count={values.length}
          index={at}
          valueText={reading}
          onInspect={(i) => {
            select(i)
            args.onInspect(i)
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 240 66" width="100%" overflow="visible">
            {args.scale === 'point' ? (
              <>
                <polyline
                  points={values.map((v, i) => i * 48 + ',' + (60 - v)).join(' ')}
                  fill="none"
                  stroke="var(--ah-chart)"
                  strokeWidth={2}
                />
                {values.map((v, i) => (
                  <circle key={i} cx={48 * i} cy={60 - v} r={i === at ? 4 : 2} fill="var(--ah-chart)" />
                ))}
              </>
            ) : (
              values.map((v, i) => (
                <rect
                  key={i}
                  x={40 * i + 3}
                  y={60 - v}
                  width={34}
                  height={v}
                  rx="2"
                  fill="var(--ah-chart)"
                  opacity={i === at ? 1 : 0.35}
                />
              ))
            )}
          </svg>
        </ChartCursor>
      </div>
    )
  },
} satisfies Meta<typeof ChartCursor>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '分桶用量',
  play: async ({ canvas, userEvent }) => {
    const chart = canvas.getByRole('slider')
    chart.focus()
    await userEvent.keyboard('{Home}{ArrowRight}')
    await expect(chart).toHaveAttribute('aria-valuetext', '10 时 · 32 K Tokens')
    await userEvent.keyboard('{Escape}')
    await expect(chart).toHaveAttribute('aria-valuenow', '6')
  },
}
export const FirstPoint: Story = {
  name: '折线与样本边界',
  args: { index: 0, scale: 'point' },
  play: async ({ canvas, userEvent }) => {
    const chart = canvas.getByRole('slider')
    chart.focus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(chart).toHaveAttribute('aria-valuenow', '1')
    await userEvent.keyboard('{PageUp}')
    await expect(chart).toHaveAttribute('aria-valuenow', '6')
  },
}
