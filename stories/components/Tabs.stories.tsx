import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tabs } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fn, waitFor } from 'storybook/test'
import { useState, useLayoutEffect } from 'react'
import { evidence, sampleStack } from '../fixtures'

/** 同一对象的互斥内容视图，如变更、日志和产物。 */
const meta = {
  id: 'kijun-tabs',
  title: '导航/Tabs 页签',
  component: Tabs,
  tags: ['autodocs'],
  parameters: guidance('Tabs'),
  args: { label: '执行证据', value: 'diff', items: evidence, onChange: fn() },
  argTypes: { value: { control: 'radio', options: ['diff', 'log', 'result'] }, items: { control: false } },
  render: (args) => {
    const [current, set] = useState(args.value)
    useLayoutEffect(() => set(args.value), [args.value])
    return (
      <div style={sampleStack}>
        <Tabs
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
} satisfies Meta<typeof Tabs>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { name: '切换证据' }
export const SkipDisabled: Story = {
  argTypes: { value: { control: 'radio', options: ['diff', 'result'] } },
  name: '跳过不可用页签',
  args: { items: evidence.map((t) => ({ ...t, disabled: t.value === 'log' })) },
  play: async ({ canvas, userEvent }) => {
    const first = canvas.getByRole('tab', { name: '代码变更' })
    first.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(canvas.getByRole('tab', { name: '结果' })).toHaveFocus()
    await waitFor(() => expect(canvas.getByRole('tabpanel')).toHaveTextContent('318 kB'))
    await userEvent.keyboard('{Home}')
    await waitFor(() => expect(first).toHaveAttribute('aria-selected', 'true'))
  },
}
