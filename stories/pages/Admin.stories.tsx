import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { controls, renderPage, type PageArgs } from './Workspace'

const meta = {
  tags: ['!manifest'],
  id: 'admin',
  title: '页面/管理后台',
  render: (args) => renderPage(args),
  args: { actor: 'Douglas', path: 'admin', dismissOnBackdrop: true },
  argTypes: controls,
  parameters: { surface: 'product' },
} satisfies Meta<PageArgs>
export default meta
type Story = StoryObj<typeof meta>

/** 管理概览只统计正在生效的权重。变更申请在审核前不影响流量。 */
export const Admin: Story = {
  name: '后台首页',
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('main')).toBeVisible()
    await expect(canvas.getAllByText('auth-eval').length).toBeGreaterThan(0)
    await userEvent.click(canvas.getByText('6 小时', { exact: true }))
    await userEvent.click(canvas.getByRole('button', { name: '查看路由' }))
    await userEvent.click(await canvas.findByRole('link', { name: '管理后台' }))
    await expect(await canvas.findByRole('radio', { name: '6 小时' })).toBeChecked()
  },
}
export const Routes: Story = {
  name: '模型路由',
  args: { path: 'routes' },
  play: async ({ canvas, userEvent }) => {
    const search = canvas.getByRole('searchbox', { name: /搜索路由/ })
    await userEvent.type(search, 'payments')
    await userEvent.click(canvas.getByRole('button', { name: /payments-review/ }))
    await userEvent.click(canvas.getByRole('link', { name: '查看路由详情' }))
    await userEvent.click(await canvas.findByRole('link', { name: '模型路由' }))
    await expect(await canvas.findByRole('button', { name: /payments-review/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(canvas.getByRole('searchbox', { name: /搜索路由/ })).toHaveValue('payments')
  },
}
export const Add: Story = {
  name: '新增路由',
  args: { path: 'add' },
  play: async ({ canvas, userEvent, args }) => {
    if (args.actor === 'Jun') return
    const name = canvas.getByRole('textbox', { name: '路由名' })
    await userEvent.clear(name)
    await userEvent.type(name, 'payments-primary')
    const submit = canvas.getByRole('button', { name: '提交审核' })
    await expect(submit).toBeDisabled()
    await expect(canvas.getByRole('link', { name: '查看现有路由' })).toBeVisible()
    await userEvent.clear(name)
    await userEvent.type(name, 'console-summary')
    await userEvent.click(submit)
    await userEvent.click(canvas.getByRole('button', { name: '提交申请' }))
    await expect(await canvas.findByRole('button', { name: '撤回申请' })).toBeEnabled()
    await expect(canvas.queryByRole('button', { name: '批准并发布' })).toBeNull()
  },
}
export const Route: Story = {
  name: '路由详情',
  args: { path: 'route' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('link', { name: '查看审计' }))
    await expect(await canvas.findByRole('searchbox', { name: /搜索事件/ })).toHaveValue('auth-eval')
    await userEvent.click(canvas.getByRole('link', { name: '查看审计详情' }))
    await expect(await canvas.findByRole('heading', { name: '延迟过高，自动分流', level: 1 })).toBeVisible()
    await expect(canvas.getByRole('main')).toHaveTextContent('act_817')
  },
}
export const Edit: Story = {
  name: '编辑路由',
  args: { path: 'edit' },
  play: async ({ canvas, userEvent, args }) => {
    if (args.actor === 'Jun') return
    const weight = canvas.getByRole('spinbutton', { name: '主集群权重' })
    await userEvent.clear(weight)
    await userEvent.type(weight, '35')
    await userEvent.click(canvas.getByRole('button', { name: '提交审核' }))
    const dialog = await canvas.findByRole('dialog')
    for (const word of ['PROD', 'auth-eval', '35%', '65%', '缩短登录等待时间', 'v12'])
      await expect(dialog).toHaveTextContent(word)
    await userEvent.click(within(dialog).getByRole('button', { name: '取消' }))
    await expect(weight).toHaveValue(35)
    await expect(canvas.getByRole('button', { name: '提交审核' })).toHaveFocus()
  },
}
export const Changes: Story = {
  name: '变更审核',
  args: { path: 'changes' },
  play: async ({ canvas, userEvent, args }) => {
    if (args.actor !== 'Douglas') return
    await userEvent.click(canvas.getByRole('button', { name: '批准并发布' }))
    const confirm = within(await canvas.findByRole('dialog'))
    const publish = confirm.getByRole('button', { name: '批准并发布' })
    await expect(publish).toBeDisabled()
    await userEvent.type(confirm.getByRole('textbox'), 'payments-review')
    await userEvent.click(publish)
    const receipt = await canvas.findByRole('region', { name: '处理结果' })
    await expect(receipt).toHaveTextContent('v7 已生效')
    await userEvent.click(within(receipt).getByRole('link', { name: '审计详情' }))
    await expect(await canvas.findByRole('heading', { name: '发布路由配置', level: 1 })).toBeVisible()
    await expect(canvas.getByRole('main')).toHaveTextContent('当时生效版本')
  },
}
export const Audit: Story = {
  name: '审计日志',
  args: { path: 'audit' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('searchbox', { name: /搜索事件/ }), 'auth-eval')
    await userEvent.click(canvas.getByRole('button', { name: /更新延迟阈值/ }))
    await userEvent.click(canvas.getByRole('link', { name: '查看审计详情' }))
    await expect(await canvas.findByRole('heading', { name: '更新延迟阈值', level: 1 })).toBeVisible()
    await userEvent.click(canvas.getByRole('link', { name: '审计日志' }))
    await expect(await canvas.findByRole('button', { name: /更新延迟阈值/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}
export const Event: Story = {
  name: '审计详情',
  args: { path: 'event' },
  play: async ({ canvas, userEvent }) => {
    const main = canvas.getByRole('main')
    await expect(main).toHaveTextContent('v12')
    await userEvent.click(canvas.getByRole('link', { name: /更新延迟阈值 act_815/ }))
    await expect(await canvas.findByRole('heading', { name: '更新延迟阈值', level: 1 })).toBeVisible()
    await expect(main).toHaveTextContent('v11')
    await userEvent.click(canvas.getByRole('link', { name: '上一条事件' }))
    await expect(await canvas.findByRole('heading', { name: '延迟过高，自动分流', level: 1 })).toBeVisible()
    await expect(main).toHaveTextContent('v12')
  },
}
