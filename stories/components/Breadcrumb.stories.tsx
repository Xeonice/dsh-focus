import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, useRef, useLayoutEffect } from 'react'
import { sampleStack } from '../fixtures'
import { Breadcrumb, Button } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 展现当前位置及可回到的上级范围。 */
const meta = {
  id: 'kijun-breadcrumb',
  title: '导航/Breadcrumb 面包屑',
  component: Breadcrumb,
  tags: ['autodocs'],
  parameters: guidance('Breadcrumb'),
  args: {
    label: '资源路径',
    items: [
      { label: '管理后台', href: '#admin' },
      { label: '模型路由', href: '#model-routing' },
      { label: 'payments-primary' },
    ],
  },
  render: (args) => {
    const [depth, setDepth] = useState(args.items.length)
    const current = useRef<HTMLDivElement>(null)
    const previous = useRef(depth)
    useLayoutEffect(() => {
      if (previous.current !== depth) current.current?.focus()
      previous.current = depth
    }, [depth])
    const next = args.items[depth]
    return (
      <div style={sampleStack}>
        <div
          onClick={(event) => {
            const link = (event.target as Element).closest('a')
            if (!link) return
            event.preventDefault()
            const index = args.items.findIndex((item) => item.href === link.getAttribute('href'))
            if (index >= 0) setDepth(index + 1)
          }}
        >
          <Breadcrumb {...args} items={args.items.slice(0, depth)} />
        </div>
        <div ref={current} tabIndex={-1}>
          {next ? (
            <Button onClick={() => setDepth(depth + 1)}>进入{next.label}</Button>
          ) : args.items.length === 2 ? (
            'auth-service · 进行中'
          ) : (
            '预发布 · 主路由权重 85%'
          )}
        </div>
      </div>
    )
  },
} satisfies Meta<typeof Breadcrumb>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('payments-primary')).toHaveAttribute('aria-current', 'page')
    await userEvent.click(canvas.getByRole('link', { name: '模型路由' }))
    await expect(canvas.getByText('模型路由')).toHaveAttribute('aria-current', 'page')
    await userEvent.click(canvas.getByRole('button', { name: '进入payments-primary' }))
    await expect(canvas.getByText('payments-primary')).toHaveAttribute('aria-current', 'page')
  },
}
export const Alternative: Story = {
  name: '短路径',
  args: { items: [{ label: '任务', href: '#tasks' }, { label: '修复登录失败' }] },
}
