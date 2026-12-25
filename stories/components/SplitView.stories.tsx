import type { Meta, StoryObj } from '@storybook/react-vite'
import { SplitView } from '../../src/system'
import { guidance } from '../guidance'
import { expect, waitFor, within } from 'storybook/test'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Button, Dialog, EmptyState, Flex, Notice, Queue, Status, TextArea } from '../../src/system'
import { inbox, details } from '../fixtures'

/** 首页将一组对象与单个对象的检查面板并置。 */
const meta = {
  id: 'kijun-splitview',
  title: 'Kijun 专用/SplitView 队列与检查面板',
  component: SplitView,
  tags: ['autodocs'],
  parameters: guidance('SplitView'),
  args: { label: '选中任务', queue: null, children: null },
  argTypes: { queue: { control: false }, children: { control: false } },
  decorators: [
    (Story) => (
      <div style={{ width: '100%', maxWidth: 1050 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SplitView>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '队列联动详情',
  render: (args) => {
    const [id, set] = useState('pay')
    const row = inbox.find((item) => item.id === id)!
    return (
      <SplitView
        label={args.label}
        queue={<Queue label="任务队列" value={id} items={inbox} onChange={set} />}
      >
        <Status label={row.status} tone={row.tone ?? 'neutral'} />
        <h2>{row.title}</h2>
        <div>{row.subtitle}</div>
        <p>{details[id]}</p>
      </SplitView>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const region = canvas.getByRole('region', { name: '选中任务' })
    await userEvent.click(canvas.getByRole('button', { name: /优化控制台/ }))
    await expect(region).toHaveTextContent('渲染耗时')
    await userEvent.click(canvas.getByRole('button', { name: /支付回调/ }))
    await expect(region).toHaveTextContent('生产库索引')
  },
}
export const Empty: Story = {
  name: '无匹配',
  args: {
    queue: <EmptyState title="没有匹配的任务">请调整搜索条件。</EmptyState>,
    children: <EmptyState title="尚未选择任务" />,
  },
}

export const ReadOnly: Story = {
  name: '键盘阅读只读详情',
  args: { label: '只读审计记录' },
  render: (args) => {
    const [id, select] = useState('A-32')
    const panel = useId()
    const items = [
      { id: 'A-31', title: '查阅结算报表', subtitle: 'A-31 · 1 条记录', status: '已归档' },
      { id: 'A-32', title: '查阅退款报表', subtitle: 'A-32 · 12 条记录', status: '已归档' },
    ]
    return (
      <div style={{ display: 'grid', gridTemplateRows: 'minmax(0, 320px)', overflow: 'auto' }}>
        <SplitView
          label={args.label}
          panelId={panel}
          queue={<Queue controls={panel} label="访问记录" items={items} value={id} onChange={select} />}
        >
          <h3>{id} · 只读审计记录</h3>
          <div>
            {Array.from({ length: id === 'A-32' ? 12 : 1 }, (_, i) => (
              <div key={i}>
                09:{String(10 + i).padStart(2, '0')} · 已查阅第 {i + 1} 页
              </div>
            ))}
          </div>
        </SplitView>
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const panel = canvas.getByRole('region', { name: '只读审计记录' })
    const last = canvas.getByRole('button', { name: /A-32/ })
    last.focus()
    // Stacked layouts scroll the outer reading area.
    if (panel.scrollHeight > panel.clientHeight + 1) {
      await waitFor(() => expect(panel).toHaveAttribute('tabindex', '0'))
      await userEvent.tab()
      await expect(panel).toHaveFocus()
      await userEvent.tab({ shift: true })
      await expect(last).toHaveFocus()
    }
    await userEvent.keyboard('{ArrowUp}')
    await expect(panel).toHaveTextContent('A-31')
    await waitFor(() => expect(panel).not.toHaveAttribute('tabindex'))
    await userEvent.keyboard('{ArrowDown}')
    await expect(panel).toHaveTextContent('已查阅第 12 页')
    await expect(last).toHaveFocus()
    if (panel.scrollHeight > panel.clientHeight + 1) {
      await userEvent.tab()
      await expect(panel).toHaveFocus()
      await userEvent.tab({ shift: true })
      await expect(last).toHaveFocus()
    }
  },
}

export const FilteredApproval: Story = {
  name: '筛选中申请到期',
  args: { label: '申请详情' },
  render: (args) => {
    // 同一项目和身份下的本地示例。业务接入还需在服务端校验范围、截止时间和写入权限。
    const requests = [
      {
        id: 'R-21',
        revision: 3,
        title: '结算报表',
        subtitle: '林禾 · R-21',
        meta: '15:00',
        target: 'reports/settlement',
      },
      {
        id: 'R-22',
        revision: 1,
        title: '退款报表',
        subtitle: '方亦 · R-22',
        meta: '16:00',
        target: 'reports/refunds',
      },
    ]
    type Request = (typeof requests)[number]
    const [selected, select] = useState(requests[0].id)
    const [closed, setClosed] = useState<Record<string, string>>({})
    const [drafts, setDrafts] = useState<Record<string, string>>({})
    const [review, setReview] = useState<{ snapshot: Request; action: '批准' | '驳回' }>()
    const panel = useId()
    const heading = useRef<HTMLHeadingElement>(null)
    const cancel = useRef<HTMLButtonElement>(null)
    const restoreHeading = useRef(false)
    const pending = requests.filter((r) => !closed[r.id])
    // 回退选择只服务浏览。打开的对话框始终读自己的快照。
    const current = pending.find((r) => r.id === selected) ?? pending[0]
    const pinned = review?.snapshot
    const draftKey = pinned ? pinned.id + '/' + pinned.revision : ''
    const reason = drafts[draftKey] ?? ''
    const valid =
      pinned &&
      pending.some((r) => r.id === pinned.id && r.revision === pinned.revision && r.target === pinned.target)
    const canSend = valid && (review?.action === '批准' || !!reason.trim())
    useLayoutEffect(() => {
      if (!review && restoreHeading.current) {
        restoreHeading.current = false
        heading.current?.focus()
      }
    }, [review, closed])
    function close() {
      restoreHeading.current = !valid || pinned?.id !== current?.id
      setReview(undefined)
    }
    function finish(expired: boolean) {
      if (!review || !valid || (!expired && !canSend)) return
      const id = review.snapshot.id
      const result = expired
        ? '已到期'
        : review.action === '批准'
          ? '已批准，待执行'
          : '已驳回 · ' + reason.trim()
      setClosed((prev) => ({ ...prev, [id]: result }))
      setDrafts((prev) => ({ ...prev, [draftKey]: '' }))
      if (expired) cancel.current?.focus()
      else {
        restoreHeading.current = true
        setReview(undefined)
      }
    }
    return (
      <SplitView
        label={args.label}
        panelId={panel}
        queue={
          <Flex vertical gap={12} align="stretch">
            <Flex align="center" justify="space-between" wrap>
              <strong>待审批 · {pending.length}</strong>
              <Button
                size="sm"
                variant="quiet"
                disabled={!Object.keys(closed).length}
                onClick={() => {
                  restoreHeading.current = true
                  setClosed({})
                  setDrafts({})
                  select(requests[0].id)
                }}
              >
                重置示例
              </Button>
            </Flex>
            {current ? (
              <Queue
                label="待审批申请"
                controls={panel}
                value={current.id}
                onChange={select}
                statusPlacement="end"
                items={pending.map((r) => ({
                  ...r,
                  meta: r.meta + ' 截止',
                  status: '待审批',
                  tone: 'waiting',
                }))}
              />
            ) : (
              <EmptyState title="没有待审批申请" />
            )}
          </Flex>
        }
      >
        <h3 tabIndex={-1} ref={heading}>
          {current ? current.title + ' · ' + current.id : '队列已处理完毕'}
        </h3>
        {current && (
          <Flex vertical align="start" gap={12} key={current.id}>
            <span>只读访问 · 测试环境 · v{current.revision}</span>
            <code>{current.target}</code>
            <span>审批截止 {current.meta} · 生效后可访问 30 分钟</span>
            <Flex wrap>
              {(['批准', '驳回'] as const).map((action) => (
                <Button
                  key={action}
                  variant={action === '批准' ? 'primary' : 'secondary'}
                  aria-haspopup="dialog"
                  onClick={() => setReview({ snapshot: { ...current }, action })}
                >
                  {action}申请
                </Button>
              ))}
            </Flex>
          </Flex>
        )}
        {Object.entries(closed).map(([id, result]) => (
          <Notice key={id} title={id + ' · ' + result} live="polite" />
        ))}
        {review && pinned && (
          <Dialog
            open
            onClose={close}
            initialFocus={cancel}
            title={review.action + '只读访问 · ' + pinned.id}
            description={pinned.title + ' · 测试环境 · v' + pinned.revision}
            footer={
              <>
                <Button ref={cancel} variant="quiet" onClick={close}>
                  取消
                </Button>
                <Button disabled={!canSend} onClick={() => finish(false)}>
                  确认{review.action}
                </Button>
              </>
            }
          >
            <code>{pinned.target}</code>
            <span>审批截止 {pinned.meta} · 生效后可访问 30 分钟</span>
            {valid ? (
              <>
                {review.action === '驳回' && (
                  <TextArea
                    label="驳回原因"
                    required
                    value={reason}
                    onChange={(e) => setDrafts({ ...drafts, [draftKey]: e.target.value })}
                  />
                )}
                <Button variant="secondary" onClick={() => finish(true)}>
                  模拟到达截止时间
                </Button>
              </>
            ) : (
              <Notice tone="warning" live="assertive" title="申请已到期">
                未提交决定。关闭后可查看其余申请。
              </Notice>
            )}
          </Dialog>
        )}
      </SplitView>
    )
  },
  play: async ({ canvas, userEvent, step }) => {
    const panel = canvas.getByRole('region', { name: '申请详情' })
    const details = within(panel)
    const queue = within(canvas.getByRole('group', { name: '待审批申请' }))
    for (const action of ['批准', '驳回']) {
      const otherDraft = action === '驳回' ? '仅限退款报表' : ''
      if (otherDraft) {
        await step('用键盘选中另一条，留下独立草稿', async () => {
          const first = queue.getByRole('button', { name: /R-21/ })
          const second = queue.getByRole('button', { name: /R-22/ })
          first.focus()
          await userEvent.keyboard('{ArrowDown}')
          await expect(second).toHaveFocus()
          await expect(details.getByRole('heading', { name: /R-22/ })).toBeVisible()
          await userEvent.click(details.getByRole('button', { name: '驳回申请' }))
          const other = within(canvas.getByRole('dialog', { name: '驳回只读访问 · R-22' }))
          await userEvent.type(other.getByRole('textbox'), otherDraft)
          await userEvent.keyboard('{Escape}')
          second.focus()
          await userEvent.keyboard('{ArrowUp}')
          await expect(first).toHaveFocus()
          await expect(details.getByRole('heading', { name: /R-21/ })).toBeVisible()
        })
      }
      await step(action + '时原申请到期', async () => {
        await userEvent.click(details.getByRole('button', { name: action + '申请' }))
        const dialog = canvas.getByRole('dialog', { name: action + '只读访问 · R-21' })
        const modal = within(dialog)
        const send = modal.getByRole('button', { name: '确认' + action })
        if (action === '驳回') {
          await expect(send).toBeDisabled()
          await userEvent.type(modal.getByRole('textbox'), '请缩小范围')
        }
        await expect(send).toBeEnabled()
        await userEvent.click(modal.getByRole('button', { name: '模拟到达截止时间' }))
        await expect(dialog).toHaveAccessibleName(action + '只读访问 · R-21')
        await expect(dialog).toHaveTextContent('reports/settlement')
        await expect(dialog).not.toHaveTextContent(/R-22|reports\/refunds/)
        await expect(modal.queryByRole('textbox')).toBeNull()
        await expect(modal.getByRole('alert')).toHaveTextContent('申请已到期')
        await expect(send).toBeDisabled()
        await userEvent.keyboard('{Escape}')
        await expect(details.getByRole('heading', { name: /R-22/ })).toHaveFocus()
        await expect(queue.queryByRole('button', { name: /R-21/ })).toBeNull()
        await expect(queue.getByRole('button', { name: /R-22/ })).toHaveAttribute('aria-pressed', 'true')
        await expect(panel).not.toHaveTextContent(/已批准|已驳回/)
        await userEvent.click(details.getByRole('button', { name: '驳回申请' }))
        const next = within(canvas.getByRole('dialog', { name: '驳回只读访问 · R-22' }))
        await expect(next.getByRole('textbox')).toHaveValue(otherDraft)
        await userEvent.keyboard('{Escape}')
        await userEvent.click(canvas.getByRole('button', { name: '重置示例' }))
        await expect(details.getByRole('heading', { name: /R-21/ })).toHaveFocus()
      })
    }
  },
}
