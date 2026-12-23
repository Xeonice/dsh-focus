import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { controls, renderPage, type PageArgs } from './Workspace'

const meta = {
  tags: ['!manifest'],
  id: 'kijun',
  title: '页面/工作台',
  render: (args) => renderPage(args),
  args: { actor: 'Douglas', path: 'home', dismissOnBackdrop: true },
  argTypes: controls,
  parameters: { surface: 'product' },
} satisfies Meta<PageArgs>
export default meta
type Story = StoryObj<typeof meta>

/** 在队列中选择任务。先查看实际操作与预检，再进入审批。 */
export const Home: Story = {
  name: '工作台首页',
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('main')).toBeVisible()
    await expect(canvas.getAllByText('修复支付回调的幂等性问题').length).toBeGreaterThan(0)
    await userEvent.click(canvas.getByRole('button', { name: /同步账单对账结果 payments-api/ }))
    await userEvent.click(canvas.getByRole('button', { name: '审查请求' }))
    await expect(await canvas.findByRole('heading', { name: '发送对账结果', level: 2 })).toBeVisible()
    await expect(canvas.getByRole('main')).toHaveTextContent('apr_311')
  },
}
export const Tasks: Story = {
  name: '任务列表',
  args: { path: 'tasks' },
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole('searchbox', { name: '搜索任务或分支' })
    await userEvent.type(search, 'payments')
    await userEvent.click(canvas.getByRole('button', { name: /同步账单对账结果/ }))
    await userEvent.click(canvas.getByRole('link', { name: '查看执行详情' }))
    await userEvent.click(await canvas.findByRole('link', { name: '任务' }))
    await expect(await canvas.findByRole('button', { name: /同步账单对账结果/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(canvas.getByRole('searchbox', { name: '搜索任务或分支' })).toHaveValue('payments')
  },
}
export const New: Story = {
  name: '新建任务',
  args: { path: 'new' },
  play: async ({ canvas, userEvent, args }) => {
    if (args.actor === 'Jun') return
    const goal = canvas.getByRole('textbox', { name: /任务目标/ })
    await userEvent.clear(goal)
    await userEvent.type(goal, '检查')
    const plan = canvas.getByRole('button', { name: '生成执行计划' })
    await expect(plan).toBeDisabled()
    await expect(goal).toHaveAccessibleDescription(/3 至 500/)
    await userEvent.type(goal, '首屏加载时间')
    await userEvent.click(canvas.getByRole('button', { name: '丢弃草稿' }))
    const modal = await canvas.findByRole('dialog')
    await expect(within(modal).getByRole('button', { name: '取消' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await expect(goal).toHaveValue('检查首屏加载时间')
    await userEvent.click(plan)
    await expect(await canvas.findByRole('button', { name: '确认并启动' })).toBeEnabled()
  },
}
export const Run: Story = {
  name: '执行详情',
  args: { path: 'run' },
  play: async ({ canvas, userEvent, args }) => {
    if (args.actor === 'Jun') return
    await userEvent.click(canvas.getByRole('button', { name: '暂停' }))
    const resume = await canvas.findByRole('button', { name: '继续' })
    await expect(resume).toHaveFocus()
    await userEvent.click(resume)
    await userEvent.click(canvas.getByRole('button', { name: '模拟推进' }))
    await expect(canvas.getByRole('button', { name: '验收并完成' })).toBeEnabled()
    await userEvent.click(canvas.getByRole('button', { name: '补充指令' }))
    const dialog = within(await canvas.findByRole('dialog'))
    await userEvent.type(dialog.getByRole('textbox'), '复核缓存')
    await userEvent.click(dialog.getByRole('button', { name: '发送指令' }))
    await expect(canvas.queryByRole('button', { name: '验收并完成' })).toBeNull()
    await expect(canvas.getByRole('button', { name: '模拟推进' })).toBeEnabled()
  },
}
export const Approvals: Story = {
  name: '生产操作审批',
  args: { path: 'approvals' },
  play: async ({ canvas, userEvent, args }) => {
    if (args.actor === 'Jun') return
    await userEvent.click(canvas.getByRole('button', { name: '批准一次' }))
    const dialog = within(await canvas.findByRole('dialog'))
    await userEvent.type(dialog.getByRole('textbox'), 'pg-prod-01')
    await userEvent.click(dialog.getByRole('button', { name: '批准一次' }))
    const receipt = await canvas.findByRole('region', { name: '处理结果' })
    await expect(receipt).toHaveTextContent('操作尚未执行')
    await userEvent.click(canvas.getByRole('link', { name: '打开任务' }))
    await userEvent.click(await canvas.findByRole('button', { name: '模拟执行一次' }))
    const evidence = canvas.getByRole('dialog')
    for (const term of ['PROD', 'payments-api', 'apr_312', 'pg-prod-01', args.actor])
      await expect(evidence).toHaveTextContent(term)
    await userEvent.keyboard('{Escape}')
    await expect(canvas.getByRole('button', { name: '模拟执行一次' })).toHaveFocus()
  },
}
export const Sandboxes: Story = {
  name: '沙箱恢复',
  args: { path: 'sandboxes' },
  play: async ({ canvas, userEvent, args }) => {
    if (args.actor === 'Jun') return
    await userEvent.click(canvas.getByRole('button', { name: '以 8 GB 恢复' }))
    await userEvent.click(canvas.getByRole('button', { name: '确认恢复' }))
    await expect(canvas.getByRole('main')).toHaveTextContent('sbx_11b209-2')
    await userEvent.click(canvas.getByRole('link', { name: '原实例' }))
    await expect(await canvas.findByRole('heading', { name: '故障记录' })).toBeVisible()
    await expect(canvas.queryByRole('button', { name: '以 8 GB 恢复' })).toBeNull()
    await userEvent.click(canvas.getByRole('link', { name: '新实例' }))
    await expect(await canvas.findByRole('heading', { name: '恢复记录' })).toBeVisible()
  },
}
export const Agents: Story = {
  name: '智能体',
  args: { path: 'agents' },
  play: async ({ canvas, userEvent, args }) => {
    if (args.actor === 'Jun') return
    await userEvent.click(canvas.getAllByRole('link', { name: '新建任务' })[1])
    const agent = await canvas.findByRole('combobox', { name: '智能体' })
    await expect(agent).toHaveValue('1')
    await userEvent.selectOptions(agent, '0')
    await userEvent.click(canvas.getByRole('radio', { name: /沙箱写入/ }))
    await userEvent.click(canvas.getByRole('link', { name: '智能体' }))
    await userEvent.click((await canvas.findAllByRole('link', { name: '新建任务' }))[1])
    await expect(await canvas.findByRole('combobox', { name: '智能体' })).toHaveValue('1')
    await expect(canvas.getByRole('radio', { name: /只读分析/ })).toBeChecked()
    await expect(canvas.getByRole('radio', { name: /沙箱写入/ })).toBeDisabled()
  },
}
export const Usage: Story = {
  name: '用量分析',
  args: { path: 'usage' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /时间范围/ }))
    await userEvent.click(canvas.getByRole('menuitemradio', { name: '过去 30 天' }))
    const plot = canvas.getByRole('slider', { name: /Token/ })
    await expect(plot).toHaveAttribute('aria-valuemax', '180')
    plot.focus()
    await userEvent.keyboard('{Home}{ArrowRight}')
    await expect(plot).toHaveAttribute('aria-valuenow', '2')
    await expect(plot.getAttribute('aria-valuetext')).toContain('前 4 小时')
    await userEvent.click(canvas.getByText('按智能体', { exact: true }))
    await expect(canvas.getByRole('radio', { name: '按智能体' })).toBeChecked()
    await expect(canvas.getByRole('table', { name: '用量明细 · 按智能体' })).toBeVisible()
    await expect(canvas.getByRole('main')).toHaveTextContent('Review Agent')
  },
}
