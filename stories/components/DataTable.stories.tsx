import type { Meta, StoryObj } from '@storybook/react-vite'
import { DataTable } from '../../src/system'
import { guidance } from '../guidance'
import { useState } from 'react'
import { EmptyState, type SortOrder } from '../../src/system'
import { routes, routeColumns, type Route, sampleTable } from '../fixtures'
import { expect, fn } from 'storybook/test'

/** 对同类型对象逐行扫描、对齐数值和比较差异。 */
const meta = {
  id: 'kijun-datatable',
  title: '数据展示/DataTable 数据表',
  component: DataTable,
  tags: ['autodocs'],
  parameters: guidance('DataTable'),
  args: {
    caption: '主集群延迟',
    rows: routes,
    columns: routeColumns,
    rowKey: (row: Route) => row.id,
    sort: { key: 'latency', direction: 'descending' },
    onSort: fn(),
  },
  argTypes: {
    columns: { control: false },
    rows: { control: false },
    sort: { control: false },
    rowKey: { control: false },
    empty: { control: false },
  },
  render: (args) => {
    const [sort, set] = useState<SortOrder | undefined>(args.sort)
    const rows = sort
      ? [...args.rows].sort((a, b) => (a.latency - b.latency) * (sort.direction === 'ascending' ? 1 : -1))
      : args.rows
    return (
      <div style={sampleTable}>
        <DataTable
          {...args}
          rows={rows}
          sort={sort}
          onSort={
            args.onSort
              ? (next) => {
                  set(next)
                  args.onSort?.(next)
                }
              : undefined
          }
        />
      </div>
    )
  },
} satisfies Meta<typeof DataTable<Route>>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '按数值排序',
  play: async ({ canvas, userEvent }) => {
    const region = canvas.getByRole('region')
    const table = canvas.getByRole('table')
    const caption = table.querySelector('caption')
    if (!caption) throw new Error('数据表缺少表名')
    const button = canvas.getByRole('button', { name: '延迟 (ms)' })
    await expect(region).toHaveAccessibleName(caption.textContent)
    await userEvent.click(button)
    await expect(canvas.getAllByRole('rowheader')[0]).toHaveTextContent('payments-primary')
    await expect(button.closest('th')).toHaveAttribute('aria-sort', 'ascending')
    const name = table.ownerDocument.createRange()
    name.selectNodeContents(caption)
    const title = name.getBoundingClientRect()
    const bounds = region.getBoundingClientRect()
    await expect(title.left >= bounds.left && title.right <= bounds.right).toBe(true)
    await userEvent.click(button)
    await expect(canvas.getAllByRole('rowheader')[0]).toHaveTextContent('auth-eval')
  },
}
export const Empty: Story = {
  name: '无匹配项',
  args: { rows: [], empty: <EmptyState title="没有匹配的路由">请调整项目或健康状态筛选。</EmptyState> },
}
export const Fixed: Story = { name: '只读顺序', args: { onSort: undefined, sort: undefined } }

export const Responsive: Story = {
  name: '窄屏逐行显示字段名',
  args: { onSort: undefined, sort: undefined, responsive: true },
  render: (args) => (
    <div style={{ width: 360, maxWidth: '100%' }}>
      <DataTable {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('table', { name: '主集群延迟' })).toBeVisible()
    await expect(canvas.getAllByRole('columnheader')).toHaveLength(3)
    await expect(canvas.getAllByRole('rowheader')).toHaveLength(3)
    await expect(canvas.getAllByText('项目', { selector: 'td span' })[0]).toBeVisible()
    await expect(canvas.queryAllByRole('button')).toHaveLength(0)
  },
}
