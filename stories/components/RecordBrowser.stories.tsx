import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordBrowser, Field, EmptyState, Button, Link } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fn } from 'storybook/test'
import { inbox } from '../fixtures'
import { useRef, useState } from 'react'
const meta = {
  id: 'kijun-recordbrowser',
  title: 'Kijun 专用/RecordBrowser 记录浏览',
  component: RecordBrowser,
  tags: ['autodocs'],
  parameters: guidance('RecordBrowser'),
  args: {
    label: '任务列表',
    panelLabel: '任务摘要',
    items: inbox,
    value: 'pay',
    onChange: fn(),
    children: '选择任务',
  },
} satisfies Meta<typeof RecordBrowser>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '浏览与筛选',
  render: (args) => {
    const [query, search] = useState('')
    const [id, select] = useState(args.value)
    const input = useRef<HTMLInputElement>(null)
    const matches = args.items.filter((item) => item.title.includes(query) || item.subtitle.includes(query))
    const chosen = matches.find((x) => x.id === id) ?? matches[0]
    return (
      <RecordBrowser
        {...args}
        items={matches}
        value={chosen?.id}
        onChange={select}
        tools={
          <Field
            label="查找任务"
            ref={input}
            value={query}
            onChange={(event) => search(event.target.value)}
          />
        }
        empty={
          <EmptyState title="没有匹配的任务">
            <Button
              onClick={() => {
                search('')
                input.current?.focus()
              }}
            >
              清空筛选
            </Button>
          </EmptyState>
        }
      >
        {chosen && (
          <>
            <h2>{chosen.title}</h2>
            <p>{chosen.subtitle}</p>
            <Link href={'#task-' + chosen.id}>查看详情</Link>
          </>
        )}
      </RecordBrowser>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const row = canvas.getByRole('button', { name: /支付回调/ })
    row.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('heading', { name: /优化控制台/ })).toBeVisible()
    const field = canvas.getByRole('textbox')
    await userEvent.type(field, '123-no-match')
    await expect(canvas.queryByRole('region')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: '清空筛选' }))
    await expect(field).toHaveFocus()
    await expect(canvas.getByRole('heading', { name: /优化控制台/ })).toBeVisible()
  },
}
export const ReturnToList: Story = {
  name: '从详情返回',
  render: () => {
    const [id, select] = useState(inbox[1].id)
    const [open, show] = useState(false)
    const [returning, restore] = useState(false)
    const row = inbox.find((item) => item.id === id)!
    if (open)
      return (
        <Button
          onClick={() => {
            show(false)
            restore(true)
          }}
        >
          返回记录
        </Button>
      )
    return (
      <RecordBrowser
        label="可选任务"
        panelLabel="选中任务"
        items={inbox}
        value={id}
        onChange={select}
        restoreFocus={returning}
      >
        <h2>{row.title}</h2>
        <Button onClick={() => show(true)}>查看详情</Button>
      </RecordBrowser>
    )
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '查看详情' }))
    await userEvent.click(canvas.getByRole('button', { name: '返回记录' }))
    await expect(canvas.getByRole('button', { name: /优化控制台/ })).toHaveFocus()
  },
}
