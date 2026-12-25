import type { Meta, StoryObj } from '@storybook/react-vite'
import { QueryTable } from '../../src/system'
import { guidance } from '../guidance'
import { expect, waitFor } from 'storybook/test'
import { useState, useEffect } from 'react'
import { routes, routeColumns, type Route } from '../fixtures'
import type { QueryState } from '../../src/system'
const meta = {
  id: 'kijun-querytable',
  title: 'Kijun 专用/QueryTable 查询表格',
  component: QueryTable,
  render: (args) => <QueryTable {...args} />,
  tags: ['autodocs'],
  parameters: guidance('QueryTable'),
  args: {
    caption: '路由延迟',
    searchLabel: '搜索路由',
    pageSize: 2,
    rows: routes,
    columns: routeColumns,
    rowKey: (row: Route) => row.id,
  },
} satisfies Meta<typeof QueryTable<Route>>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '本地检索与排序',
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole('searchbox')
    await userEvent.click(canvas.getByRole('button', { name: '延迟 (ms)' }))
    await expect(canvas.getAllByRole('rowheader')[0]).toHaveTextContent('payments-primary')
    await userEvent.type(field, 'absent')
    await expect(canvas.getByText('没有匹配的记录')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: '清空查询' }))
    await expect(field).toHaveFocus()
    await expect(canvas.getAllByRole('rowheader')).toHaveLength(2)
  },
}
export const Remote: Story = {
  name: '服务端查询与分页',
  render: (args) => {
    const [state, update] = useState<QueryState>({ query: '', page: 2 })
    const [applied, complete] = useState(state)
    // Simulate an asynchronous service. Replacing the request cancels the previous response.
    useEffect(() => {
      if (state === applied) return
      const timer = window.setTimeout(() => complete(state), 180)
      return () => window.clearTimeout(timer)
    }, [state, applied])
    const result = routes.filter((r) => r.project.includes(applied.query.trim()))
    const sorted = applied.sort
      ? [...result].sort(
          (a, b) => (a.latency - b.latency) * (applied.sort?.direction === 'descending' ? -1 : 1),
        )
      : result
    return (
      <QueryTable
        {...args}
        pageSize={2}
        remote={{ total: result.length }}
        rows={sorted.slice((applied.page - 1) * 2, applied.page * 2)}
        value={state}
        onChange={update}
        loading={state !== applied}
      />
    )
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('rowheader')).toHaveTextContent('payments-primary')
    const sort = () => canvas.getByRole('button', { name: '延迟 (ms)' })
    sort().focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(canvas.getAllByRole('rowheader')).toHaveLength(2))
    await expect(canvas.getAllByRole('rowheader')[0]).toHaveTextContent('payments-primary')
    await expect(sort()).toHaveFocus()
    await userEvent.click(canvas.getByRole('button', { name: '下一页' }))
    await waitFor(() => expect(canvas.getByRole('rowheader')).toHaveTextContent('auth-eval'))
    await expect(canvas.getByRole('button', { name: '第 2 页' })).toHaveFocus()
    await userEvent.click(canvas.getByRole('button', { name: '上一页' }))
    const field = canvas.getByRole('searchbox')
    field.focus()
    await waitFor(() => expect(canvas.getAllByRole('rowheader')).toHaveLength(2))
    await expect(field).toHaveFocus()
  },
}
export const Retry: Story = {
  name: '加载失败与重试',
  render: (args) => {
    const [failed, setFailed] = useState(true)
    return (
      <QueryTable
        {...args}
        error={failed ? '未能读取路由，请检查连接。' : undefined}
        onRetry={() => setFailed(false)}
      />
    )
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('查询失败')).toBeVisible()
    await expect(canvas.queryByRole('table')).toBeNull()
    const retry = canvas.getByRole('button', { name: '重试' })
    const message = canvas.getByText('未能读取路由，请检查连接。')
    await expect(message).toBeVisible()
    const range = message.ownerDocument.createRange()
    range.selectNodeContents(message)
    const button = retry.getBoundingClientRect()
    // On narrow screens the action can wrap below the last line of text.
    for (const line of Array.from(range.getClientRects())) {
      await expect(Math.max(button.left - line.right, button.top - line.bottom)).toBeGreaterThanOrEqual(8)
    }
    await userEvent.click(retry)
    await expect(canvas.getByRole('table')).toBeVisible()
    await expect(canvas.getByRole('region', { name: '路由延迟' })).toHaveFocus()
  },
}
