import type { Meta, StoryObj } from '@storybook/react-vite'
import { AppShell, QueuePage, EvidenceBlock, PageHeader, Icon } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'
import { useState } from 'react'
import { inbox, details } from '../fixtures'
const meta = {
  id: 'kijun-appshell',
  title: 'Kijun 专用/AppShell 应用外框',
  component: AppShell,
  tags: ['autodocs'],
  parameters: { ...guidance('AppShell'), surface: 'product' },
  args: {
    workspace: '星河研发',
    navigation: [
      { label: '任务', icon: 'Layers', href: '#tasks', current: true },
      { label: '审核', icon: 'Inbox', href: '#reviews' },
    ],
    account: { name: '林宁', initials: 'LN', role: '管理员' },
    children: null,
  },
} satisfies Meta<typeof AppShell>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '工作台与队列',
  render: (args) => {
    const [page, navigate] = useState('#tasks')
    const [value, select] = useState(inbox[0].id)
    const [query, search] = useState('')
    const [scope, changeScope] = useState('all')
    const scoped = inbox.filter((row) => scope === 'all' || row.subtitle === scope)
    const reviews = scoped.filter((row) => row.status === '待审批')
    const data = page === '#tasks' ? scoped : reviews
    const rows = data.filter((row) => [row.title, row.subtitle].join(' ').includes(query))
    const current = rows.find((r) => r.id === value) ?? rows[0]
    return (
      <AppShell
        workspace={args.workspace}
        account={args.account}
        navigation={args.navigation.map((item) => ({
          ...item,
          current: page === item.href,
          count: item.href === '#reviews' ? reviews.length : undefined,
        }))}
        onNavigate={(href) => {
          navigate(href)
          search('')
        }}
        onHome={() => {
          navigate('#tasks')
          search('')
        }}
        project={{
          value: scope,
          options: [
            { value: 'all', label: '全部项目' },
            ...inbox.map((row) => ({
              label: row.subtitle,
              value: row.subtitle,
              icon:
                row.id === 'pay' ? (
                  <span aria-hidden="true">
                    <Icon name="Box" size={17} />
                  </span>
                ) : undefined,
            })),
          ],
          onChange: (key) => {
            changeScope(key)
            search('')
          },
        }}
      >
        <QueuePage
          title={page === '#tasks' ? '任务队列' : '待审核'}
          count={data.length}
          scopeKey={page + ':' + scope}
          items={rows}
          value={current?.id}
          onChange={select}
          searchLabel="搜索任务"
          query={query}
          onQueryChange={search}
          onClear={() => search('')}
          panelLabel="任务详情"
        >
          {current && (
            <>
              <h2>{current.title}</h2>
              <p>{details[current.id]}</p>
              {current.id === 'pay' && (
                <EvidenceBlock
                  title="集成测试记录"
                  format="log"
                  text={Array.from({ length: 18 }, (_, i) =>
                    [
                      '用例 ' + String(i + 1).padStart(2, '0') + '   并发请求 ' + (i + 1) * 2 + ' 次',
                      '写入 1 次，重复请求已合并',
                      '断言通过',
                    ].join('\n'),
                  ).join('\n')}
                />
              )}
            </>
          )}
        </QueuePage>
      </AppShell>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const header = canvas.getByRole('banner')
    const expand = canvas.queryByRole('button', { name: '展开导航' })
    if (expand) {
      const project = canvas.getByRole('button', { name: 'payments-api' })
      await expect(project.querySelector('svg')).toBeVisible()
      const web = canvas.getByRole('button', { name: 'web-console' })
      await expect(web.querySelector('[data-initial="W"]')).toBeVisible()
      await expect(header).toContainElement(expand)
      await userEvent.click(expand)
      const close = canvas.getByRole('button', { name: '收起导航' })
      await expect(close).toHaveFocus()
      const handle = canvas.queryByRole('separator', { name: '调整侧栏宽度' })
      if (handle) {
        handle.focus()
        await userEvent.keyboard('{ArrowRight}')
        await expect(handle).toHaveAttribute('aria-valuenow', '236')
        await userEvent.keyboard('{Enter}')
      }
      await userEvent.click(close)
      await expect(canvas.getByRole('button', { name: '展开导航' })).toHaveFocus()
    } else {
      const open = canvas.getByRole('button', { name: '打开导航' })
      await userEvent.click(open)
      await expect(canvas.getByRole('dialog')).toBeVisible()
      await userEvent.keyboard('{Escape}')
      await expect(open).toHaveFocus()
    }
    const profile = canvas.getByRole('button', { name: /账户菜单/ })
    await userEvent.click(profile)
    await expect(canvas.getByRole('menu')).toBeVisible()
    await userEvent.click(canvas.getByRole('searchbox'))
    await expect(canvas.queryByRole('menu')).toBeNull()
  },
}
export const Expanded: Story = {
  name: '展开的管理后台',
  args: {
    admin: true,
    environment: 'PROD',
    defaultCollapsed: false,
    project: 'payments-api',
    navigation: [{ label: '运行策略', icon: 'Layers', href: '#policy', current: true }],
    children: <PageHeader title="运行策略" desc="当前项目的生产环境设置。" />,
  },
  play: async ({ canvas, userEvent }) => {
    const close = canvas.queryByRole('button', { name: '收起导航' })
    if (close) {
      await userEvent.click(close)
      await expect(canvas.getByRole('button', { name: '展开导航' })).toBeVisible()
      await userEvent.click(canvas.getByRole('button', { name: '展开导航' }))
    }
    await expect(canvas.getByRole('heading', { name: '运行策略' })).toBeVisible()
  },
}
