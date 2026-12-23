import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within, waitFor } from 'storybook/test'
import { controls, renderPage, type PageArgs } from './Workspace'

const meta = {
  tags: ['!manifest'],
  id: 'flow',
  title: '业务模式/任务与治理',
  render: (args) => renderPage(args),
  args: { path: 'home', actor: 'Douglas', dismissOnBackdrop: true },
  argTypes: controls,
  parameters: { surface: 'product' },
} satisfies Meta<PageArgs>
export default meta
type Story = StoryObj<typeof meta>

export const AppShell: Story = { name: '应用壳层' }
export const CommandPalette: Story = {
  name: '全局搜索',
  args: { path: 'tasks?palette=1' },
  play: async ({ canvas }) => {
    const input = await canvas.findByRole('combobox', { name: '输入关键词' })
    await waitFor(() => expect(input).toBeVisible())
  },
}
export const TaskComposer: Story = { name: '新建任务', args: { path: 'new' } }
export const RunTimeline: Story = { name: '执行过程', args: { path: 'run' } }
export const ApprovalReview: Story = {
  name: '生产审批',
  args: { path: 'approvals' },
  play: async ({ canvas, userEvent, step, args }) => {
    if (args.actor === 'Jun') {
      await expect(canvas.getByRole('button', { name: '批准一次' })).toBeDisabled()
      await expect(canvas.getByRole('button', { name: '拒绝' })).toBeDisabled()
      return
    }
    await step('批准前先显示完整证据', async () => {
      await expect(canvas.getByRole('main')).toHaveTextContent('CREATE UNIQUE INDEX')
      await userEvent.click(canvas.getByRole('button', { name: '批准一次' }))
    })
    const dialog = within(await canvas.findByRole('dialog', { name: '批准一次生产操作' }))
    const visible = canvas.getByRole('dialog')
    for (const name of ['PROD', 'payments-api', 'apr_312', 'db_migrate', 'pg-prod-01'])
      await expect(visible).toHaveTextContent(name)
    const confirm = dialog.getByRole('button', { name: '批准一次' })
    const target = dialog.getByRole('textbox')
    await step('目标不符时阻止提交', async () => {
      await expect(confirm).toBeDisabled()
      await userEvent.type(target, 'pg-prod-02')
      await expect(confirm).toBeDisabled()
    })
    await step('目标相符才允许确认，取消后保留原状态', async () => {
      await userEvent.clear(target)
      await userEvent.type(target, 'pg-prod-01')
      await expect(confirm).toBeEnabled()
      await userEvent.click(dialog.getByRole('button', { name: '取消' }))
      await expect(canvas.getByRole('button', { name: '批准一次' })).toBeEnabled()
    })
  },
}
export const SandboxRecovery: Story = { name: '沙箱恢复', args: { path: 'sandboxes' } }
export const UsageChart: Story = { name: '用量趋势', args: { path: 'usage' } }
export const LatencyChart: Story = { name: '延迟监控', args: { path: 'admin' } }
export const RouteEditor: Story = {
  name: '路由编辑与保护上限',
  args: { path: 'edit' },
  play: async ({ canvas, userEvent, step, args }) => {
    if (args.actor === 'Jun') {
      await expect(canvas.getByText('当前身份仅可查看')).toBeVisible()
      await expect(canvas.queryByRole('spinbutton')).toBeNull()
      return
    }
    const input = canvas.getByRole('spinbutton', { name: '主集群权重' })
    const submit = canvas.getByRole('button', { name: '提交审核' })
    await step('错误值保留原文，禁止提交', async () => {
      await userEvent.clear(input)
      await userEvent.type(input, '115')
      await expect(input).toHaveValue(115)
      await expect(input).toHaveAttribute('aria-invalid', 'true')
      await expect(submit).toBeDisabled()
      await userEvent.clear(input)
      await userEvent.type(input, '75')
      await expect(input).toHaveAccessibleDescription(/不能超过 65%/)
      await expect(submit).toBeDisabled()
    })
    await step('有效值恢复预览', async () => {
      await userEvent.clear(input)
      await userEvent.type(input, '35')
      await expect(input).not.toHaveAttribute('aria-invalid')
      await expect(submit).toBeEnabled()
    })
  },
}
export const ChangeReview: Story = { name: '配置审核与双人复核', args: { path: 'changes' } }
export const AuditRecord: Story = { name: '审计详情', args: { path: 'event' } }
export const ReadOnly: Story = {
  name: '观察者无法写入',
  args: { path: 'edit', actor: 'Jun' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('当前身份仅可查看')).toBeVisible()
    await expect(canvas.queryByRole('button', { name: '提交审核' })).toBeNull()
  },
}
export const OwnChange: Story = {
  name: '申请人不可自行发布',
  args: { path: 'changes', actor: 'Min' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: '撤回申请' })).toBeEnabled()
    await expect(canvas.queryByRole('button', { name: '批准并发布' })).toBeNull()
  },
}

/** The active version moved while Min's request was open. Keep the original evidence intact. */
export const StaleChange: Story = {
  name: '基线已过期',
  args: { path: 'changes' },
  render: (args) =>
    renderPage(args, (db) => {
      const route = db.active.find((row) => row.id === 'payments-review')!
      const prior = route.traffic
      route.traffic = 70
      route.version += 1
      route.changedAt = db.anchor - 120000
      db.events.push({
        id: 'act_0826',
        category: 'route',
        time: route.changedAt,
        who: '系统',
        subject: route.id,
        project: route.project,
        title: '同步生产路由配置',
        detail: '生产配置已更新至 v' + route.version + '。',
        effect: '已生效',
        diff: '- 主集群权重  ' + prior + '%\n+ 主集群权重  70%',
      })
      db.next = 826
      db.events.sort((a, b) => b.time - a.time)
    }),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('申请已过期，无法发布')).toBeVisible()
    await expect(canvas.getByRole('button', { name: '批准并发布' })).toBeDisabled()
    await expect(canvas.getByRole('button', { name: '拒绝' })).toBeEnabled()
    await expect(canvas.getByRole('link', { name: '查看当前版本' })).toBeVisible()
  },
}

/** A refusal must carry a reason and stop the run without executing the request. */
export const RefuseRequest: Story = {
  name: '拒绝外发与中止回执',
  args: { path: 'approvals/apr_311', actor: 'Douglas' },
  play: async ({ canvas, userEvent, step }) => {
    await userEvent.click(canvas.getByRole('button', { name: '拒绝' }))
    const layer = await canvas.findByRole('dialog', { name: '拒绝此操作并结束任务' })
    const dialog = within(layer)
    const action = dialog.getByRole('button', { name: '确认拒绝' })
    await step('再次核对工具、环境和申请', async () => {
      for (const label of ['PROD', 'payments-api', 'apr_311', 'http_post', 'billing.example.com'])
        await expect(layer).toHaveTextContent(label)
      await userEvent.type(dialog.getByRole('textbox'), '   ')
      await expect(action).toBeDisabled()
    })
    await step('拒绝原因写入回执，生产操作保持未执行', async () => {
      await userEvent.type(dialog.getByRole('textbox'), '对账批次需要人工核对')
      await userEvent.click(action)
      await waitFor(() => expect(canvas.getByRole('main')).toHaveTextContent('对账批次需要人工核对'))
      await expect(canvas.getByRole('main')).toHaveTextContent('已中止')
      await expect(canvas.queryByRole('button', { name: '批准一次' })).toBeNull()
    })
  },
}
