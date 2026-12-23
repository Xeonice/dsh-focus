import type { Meta, StoryObj } from '@storybook/react-vite'
import { useId, useState } from 'react'
import { sampleStack } from '../fixtures'
import { Anchor } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在长文档中按章节跳转，同时显示阅读位置。 */
const meta = {
  id: 'kijun-anchor',
  title: '导航/Anchor 锚点',
  component: Anchor,
  tags: ['autodocs'],
  parameters: guidance('Anchor'),
  args: {
    label: '本页目录',
    items: [
      { href: '#usage', label: '用量摘要', current: true },
      { href: '#period', label: '统计周期' },
    ],
  },
  render: (args) => {
    const prefix = useId()
    const [current, set] = useState(args.items.find((item) => item.current)?.href)
    return (
      <div style={sampleStack}>
        <Anchor
          {...args}
          items={args.items.map((item) => ({ ...item, current: item.href === current }))}
          onJump={(href) => {
            set(href)
            const target = document.getElementById(prefix + href.slice(1))
            target?.focus({ preventScroll: true })
            target?.scrollIntoView({ block: 'nearest' })
          }}
        />
        {args.items.map((item) => (
          <section key={item.href} tabIndex={-1} id={prefix + item.href.slice(1)} aria-label={item.label}>
            <strong>{item.label}</strong>
            <div>
              {item.href === '#usage'
                ? '本期已结算 128 次运行，共 18,240 Tokens。'
                : '按项目时区汇总过去 24 小时的用量。'}
            </div>
          </section>
        ))}
      </div>
    )
  },
} satisfies Meta<typeof Anchor>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('button', { name: '用量摘要' })).toHaveAttribute('aria-current', 'location')
    await userEvent.click(canvas.getByRole('button', { name: '统计周期' }))
    await expect(canvas.getByRole('region', { name: '统计周期' })).toHaveFocus()
    await expect(canvas.getByRole('button', { name: '统计周期' })).toHaveAttribute('aria-current', 'location')
  },
}
export const Alternative: Story = {
  name: '定位到下一节',
  args: {
    items: [
      { href: '#usage', label: '用量摘要' },
      { href: '#period', label: '统计周期', current: true },
    ],
  },
}
