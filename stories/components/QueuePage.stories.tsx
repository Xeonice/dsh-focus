import type { Meta, StoryObj } from '@storybook/react-vite'
import { QueuePage, Button, Dropdown, EvidenceBlock } from '../../src/system'
import { guidance } from '../guidance'
import { expect, waitFor, fn } from 'storybook/test'
import { useId, useState } from 'react'
import { inbox, details } from '../fixtures'
const meta = {
  id: 'kijun-queuepage',
  title: 'Kijun 专用/QueuePage 队列首页',
  component: QueuePage,
  tags: ['autodocs'],
  parameters: guidance('QueuePage'),
  args: {
    title: '任务队列',
    scopeKey: 'teams',
    searchLabel: '搜索任务',
    panelLabel: '任务详情',
    query: '',
    items: inbox,
    onChange: fn(),
    onQueryChange: fn(),
    children: null,
  },
} satisfies Meta<typeof QueuePage>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '搜索、选择和恢复',
  render: (args) => {
    const [query, search] = useState('')
    const [value, select] = useState(inbox[0].id)
    const rows = inbox.filter((row) => [row.title, row.subtitle].join(' ').includes(query.trim()))
    const current = rows.find((row) => row.id === value) ?? rows[0]
    return (
      <div style={{ width: '100%', height: 'min(70dvh,32rem)' }}>
        <QueuePage
          title={args.title}
          scopeKey={args.scopeKey}
          items={rows}
          query={query}
          searchLabel={args.searchLabel}
          onQueryChange={search}
          value={current?.id}
          onChange={select}
          panelLabel={args.panelLabel}
          onClear={() => search('')}
        >
          {current && (
            <>
              <h2>{current.title}</h2>
              <p>{details[current.id]}</p>
            </>
          )}
        </QueuePage>
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole('searchbox')
    const first = canvas.getByRole('button', { name: /支付回调/ })
    first.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('region')).toHaveTextContent('渲染耗时')
    await userEvent.type(search, 'notfound')
    await expect(canvas.getByRole('region')).not.toHaveTextContent('渲染耗时')
    await userEvent.click(canvas.getByRole('button', { name: '清除筛选' }))
    await expect(search).toHaveFocus()
    await expect(canvas.getByRole('region')).toHaveTextContent('渲染耗时')
  },
}
export const Filters: Story = {
  name: '两个筛选与分组标题',
  render: (args) => {
    const [query, search] = useState('')
    const [project, setProject] = useState('all')
    const [status, setStatus] = useState('all')
    const [value, select] = useState(inbox[0].id)
    const rows = inbox.filter(
      (row) =>
        (project === 'all' || row.subtitle === project) &&
        (status === 'all' || row.status === status) &&
        row.title.includes(query.trim()),
    )
    const current = rows.find((row) => row.id === value) ?? rows[0]
    const choices = (all: string, values: string[]) => [
      { value: 'all', label: all },
      ...values.map((label) => ({ value: label, label })),
    ]
    return (
      <div style={{ width: '100%', height: 'min(75dvh,32rem)' }}>
        <QueuePage
          title={args.title}
          scopeKey={args.scopeKey}
          items={rows.map((row) => ({ ...row, group: row.status }))}
          groups={['待审批', '运行中', '已完成']
            .map((name) => ({ name, count: rows.filter((row) => row.status === name).length }))
            .filter(({ count }) => count)
            .map(({ name, count }) => ({ id: name, heading: `${name}（${count}）` }))}
          statusPlacement="group"
          query={query}
          searchLabel={args.searchLabel}
          onQueryChange={search}
          filters={
            <>
              <Dropdown
                label="筛选项目"
                value={project}
                onSelect={setProject}
                items={choices('全部项目', ['payments-api', 'web-console', 'auth-service'])}
              />
              <Dropdown
                label="筛选状态"
                value={status}
                onSelect={setStatus}
                items={choices('全部状态', ['待审批', '运行中', '已完成'])}
              />
            </>
          }
          value={current?.id}
          onChange={select}
          panelLabel={args.panelLabel}
          onClear={() => {
            search('')
            setProject('all')
            setStatus('all')
          }}
        >
          {current && (
            <>
              <h2>{current.title}</h2>
              <p>{details[current.id]}</p>
            </>
          )}
        </QueuePage>
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const heading = canvas.getByRole('heading', { level: 2, name: '待审批（1）' })
    await expect(getComputedStyle(heading).fontSize).toBe('12px')
    const project = canvas.getByRole('button', { name: '全部项目，筛选项目' })
    const status = canvas.getByRole('button', { name: '全部状态，筛选状态' })
    await userEvent.click(project)
    await userEvent.click(canvas.getByRole('menuitemradio', { name: 'web-console' }))
    await expect(project).toHaveTextContent('web-console')
    await expect(project).toHaveAccessibleName('web-console，筛选项目')
    await expect(canvas.queryByRole('heading', { name: '待审批（1）' })).toBeNull()
    await expect(canvas.getByRole('region')).toHaveTextContent('渲染耗时')
    await userEvent.click(status)
    await userEvent.click(canvas.getByRole('menuitemradio', { name: '已完成' }))
    await expect(canvas.getByText('没有匹配的记录')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: '清除筛选' }))
    await expect(project).toHaveTextContent('全部项目')
    await expect(status).toHaveTextContent('全部状态')
    await expect(canvas.getByRole('searchbox')).toHaveFocus()
  },
}
export const Evidence: Story = {
  name: '切换对象和刷新长详情',
  render: (args) => {
    const [value, select] = useState(inbox[0].id)
    const [version, update] = useState(1)
    const [query, search] = useState('')
    const rows = [
      ...inbox,
      ...Array.from({ length: 7 }, (_, index) => ({
        id: 'batch-' + index,
        title: '核对构建产物 · 第 ' + (index + 1) + ' 批',
        subtitle: 'build-service',
        status: '已完成',
        tone: 'positive' as const,
      })),
    ].filter((item) => item.title.includes(query))
    const current = rows.find((row) => row.id === value) ?? rows[0]
    return (
      <div style={{ width: '100%', height: 'min(75dvh, 30rem)' }}>
        <QueuePage
          title={args.title}
          scopeKey={args.scopeKey}
          items={rows}
          query={query}
          searchLabel={args.searchLabel}
          onQueryChange={search}
          value={current?.id}
          onChange={select}
          panelLabel={args.panelLabel}
          onClear={() => search('')}
        >
          <h2>{current?.title}</h2>
          <Button onClick={() => update((previous) => previous + 1)}>刷新详情</Button>
          <p>版本 {version}</p>
          <EvidenceBlock
            title="执行日志"
            format="log"
            text={Array.from({ length: 48 }, (_, i) => '记录 ' + (i + 1) + ' · ' + current?.subtitle).join(
              '\n',
            )}
          />
        </QueuePage>
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const region = canvas.getByRole('region')
    if (region.scrollHeight > region.clientHeight + 100) {
      const log = canvas.getByRole('figure').querySelector('pre')!
      await expect(log.scrollHeight).toBeLessThanOrEqual(log.clientHeight + 1)
      region.scrollTop = 100
      canvas.getByRole('button', { name: '刷新详情' }).click()
      await waitFor(() => expect(canvas.getByText('版本 2')).toBeVisible())
      await expect(region.scrollTop).toBeGreaterThan(90)
    }
    const first = canvas.getByRole('button', { name: /支付回调/ })
    first.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(region.scrollTop).toBe(0)
    await expect(canvas.getByRole('button', { name: /优化控制台/ })).toHaveFocus()
    const last = canvas.getByRole('button', { name: /第 7 批/ })
    const list = last.closest<HTMLElement>('[data-kijun-region="list"]')!
    list.scrollTop += last.getBoundingClientRect().top - list.getBoundingClientRect().bottom + 20
    await userEvent.keyboard('{End}')
    await expect(last).toHaveFocus()
    await expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      list.getBoundingClientRect().bottom + 1,
    )
    await userEvent.keyboard('{Home}')
    await expect(first).toHaveFocus()
    await expect(first.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      list.getBoundingClientRect().top - 1,
    )
  },
}

export const Position: Story = {
  name: '按范围和对象恢复阅读位置',
  render: (args) => {
    const [value, select] = useState(inbox[0].id)
    const [range, change] = useState('current')
    const [query, search] = useState('')
    const [target, setTarget] = useState<'start' | 'note' | 'offset'>('start')
    const note = useId()
    const rows = inbox.filter((r) => r.title.includes(query))
    const selected = rows.find((r) => r.id === value) ?? rows[0]
    return (
      <div style={{ width: '100%', height: 'min(75dvh,30rem)' }}>
        <QueuePage
          title={args.title}
          scopeKey={range}
          items={rows}
          value={selected?.id}
          onChange={select}
          query={query}
          searchLabel={args.searchLabel}
          onQueryChange={search}
          onClear={() => search('')}
          panelLabel={args.panelLabel}
          action={
            <Button size="sm" onClick={() => change((r) => (r === 'current' ? 'archive' : 'current'))}>
              {range === 'current' ? '查看归档' : '查看当前'}
            </Button>
          }
          position={
            target === 'start'
              ? undefined
              : {
                  scopeKey: 'current',
                  value: inbox[0].id,
                  ...(target === 'note' ? { anchorId: note } : { top: 140 }),
                }
          }
        >
          <h2>{selected?.title}</h2>
          {range === 'current' && selected?.id === inbox[0].id && (
            <>
              <Button onClick={() => setTarget('note')}>定位到检查结论</Button>
              <Button onClick={() => setTarget('offset')}>恢复上次位置</Button>
            </>
          )}
          {Array.from({ length: 44 }, (_, i) => (
            <p key={i} id={i === 19 ? note : undefined}>
              {i === 19 ? '检查结论' : i + 1 + ' · ' + selected?.subtitle}
            </p>
          ))}
        </QueuePage>
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const panel = canvas.getByRole('region')
    if (panel.scrollHeight > panel.clientHeight + 200) {
      await userEvent.click(canvas.getByRole('button', { name: '定位到检查结论' }))
      const note = canvas.getByText('检查结论')
      await expect(
        Math.abs(note.getBoundingClientRect().top - panel.getBoundingClientRect().top),
      ).toBeLessThan(2)
      panel.scrollTop = 0
      await userEvent.click(canvas.getByRole('button', { name: '恢复上次位置' }))
      await expect(panel.scrollTop).toBe(140)
      await userEvent.click(canvas.getByRole('button', { name: '查看归档' }))
      await expect(panel.scrollTop).toBe(0)
      await userEvent.click(canvas.getByRole('button', { name: '查看当前' }))
      await expect(panel.scrollTop).toBe(140)
    }
  },
}
