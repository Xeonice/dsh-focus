import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, waitFor } from 'storybook/test'
import { Button, SelectField } from '@douglas-agent/kijun'
import { TaskInbox, type InboxRow } from '../examples/TaskInbox'

// Test the same package entry and consumer files that ship in the tarball.
const projects = [
  { value: 'payments-api', label: '支付服务' },
  { value: 'web-console', label: '控制台' },
  { value: 'docs', label: '文档服务' },
]
const data: Record<string, InboxRow[]> = {
  'payments-api': [
    {
      id: 'a',
      title: '支付回调去重',
      project: 'payments-api',
      status: 'waiting_approval',
      summary: '准备为支付回调创建唯一索引。请先审查生产库、迁移语句和回滚计划。',
    },
    {
      id: 'b',
      title: '验证账单对账结果',
      project: 'payments-api',
      status: 'running',
      summary: '正在核对重试请求，已完成 12 组样本。',
    },
  ],
  'web-console': [
    {
      id: 'a',
      title: '核对控制台界面',
      project: 'web-console',
      status: 'succeeded',
      summary: '浅色与深色主题的检查均已完成。',
    },
    {
      id: 'b',
      title: '导出报表',
      project: 'web-console',
      status: 'failed',
      summary: '报表生成时超过内存上限。可以缩小查询时间范围后重试。',
    },
  ],
  docs: [],
}
function Client({ mode }: { mode: 'light' | 'dark' }) {
  const [project, select] = useState('payments-api')
  const [message, notify] = useState('')
  function change(value: string) {
    select(value)
    notify('')
  }
  return (
    <main className="kijun-client">
      <header>
        <h1>任务收件箱</h1>
        <SelectField label="当前项目" value={project} onChange={(e) => change(e.target.value)}>
          {projects.map(({ value, label }) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </SelectField>
      </header>
      <TaskInbox
        scopeKey={project}
        mode={mode}
        rows={data[project]}
        onInspect={(id) => notify('已请求查看 ' + project + ' / ' + id + ' 的详情。此示例只回传对象标识。')}
        onBack={() => change('payments-api')}
      />
      <div role="status" className="kijun-client-response">
        {message && (
          <>
            {message}
            <Button size="sm" onClick={() => notify('')}>
              收起
            </Button>
          </>
        )}
      </div>
    </main>
  )
}
const meta = {
  id: 'integration',
  title: '交付/项目接入',
  tags: ['!manifest'],
  render: (_, ctx) => <Client mode={ctx.globals.theme === 'dark' ? 'dark' : 'light'} />,
  parameters: { controls: { disable: true } },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const TaskInboxExample: Story = {
  name: '任务收件箱',
  play: async ({ canvas, userEvent, step }) => {
    const project = canvas.getByRole('combobox', { name: '当前项目' })
    await step('选择任务只改变详情，操作另行触发', async () => {
      await userEvent.click(canvas.getByRole('button', { name: /验证账单对账结果/ }))
      await expect(canvas.getByRole('heading', { name: '验证账单对账结果' })).toBeVisible()
      await expect(canvas.queryByText(/已请求查看/)).toBeNull()
      await userEvent.click(canvas.getByRole('button', { name: '查看详情' }))
      await expect(canvas.getByText(/已请求查看 payments-api \/ b/)).toBeVisible()
    })
    await step('不同项目的对象 ID 可以重复，切换后不保留旧选择', async () => {
      await userEvent.selectOptions(project, 'web-console')
      await waitFor(() => expect(canvas.getByRole('heading', { name: '核对控制台界面' })).toBeVisible())
      await expect(canvas.queryByText(/已请求查看/)).toBeNull()
    })
    await step('空项目允许返回有任务的项目', async () => {
      await userEvent.selectOptions(project, 'docs')
      await userEvent.click(canvas.getByRole('button', { name: '选择项目' }))
      await expect(canvas.getByRole('heading', { name: '支付回调去重' })).toBeVisible()
      await expect(canvas.getByRole('button', { name: '审查请求' })).toBeEnabled()
    })
  },
}
