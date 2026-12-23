import { sampleRow, sampleStack, useReplacementFocus } from '../fixtures'
import { useRef, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button, Dialog, Field, Message } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fn } from 'storybook/test'

/** 触发当前区域最重要的动作。 */
const meta = {
  id: 'focus-button',
  title: '通用/Button 按钮',
  component: Button,
  tags: ['autodocs'],
  parameters: guidance('Button'),
  args: {
    children: '审查请求',
    type: 'button',
    variant: 'primary',
    size: 'md',
    loading: false,
    disabled: false,
  },
  argTypes: {
    children: { control: 'text' },
    variant: { control: 'inline-radio', options: ['primary', 'secondary', 'quiet', 'danger'] },
    size: { control: 'inline-radio', options: ['md', 'sm'] },
  },
} satisfies Meta<typeof Button>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '主操作',
  render: (args) => {
    const [open, show] = useState(false)
    return (
      <>
        <Button
          type={args.type}
          variant={args.variant}
          size={args.size}
          loading={args.loading}
          disabled={args.disabled}
          aria-haspopup="dialog"
          onClick={() => show(true)}
        >
          {args.children}
        </Button>
        <Dialog
          title="审查分流请求"
          open={open}
          onClose={() => show(false)}
          description="预发布 · payments-api · 等待审批"
        >
          候选路由权重由 15% 调至 25%。关闭预览不会批准或执行变更。
        </Dialog>
      </>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: '审查请求' })
    await userEvent.click(trigger)
    await expect(canvas.getByRole('dialog')).toHaveTextContent('15% 调至 25%')
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveFocus()
  },
}
export const Secondary: Story = {
  name: '次操作',
  args: { children: '返回列表', variant: 'secondary' },
  render: (args) => {
    const [list, show] = useState(false)
    const root = useReplacementFocus(list)
    return (
      <div ref={root} style={sampleStack}>
        {list ? (
          <>
            <strong>任务列表 · 2 项</strong>
            <Button onClick={() => show(false)}>查看支付回调任务</Button>
            <span>优化控制台首屏 · 运行中</span>
          </>
        ) : (
          <>
            <strong>修复支付回调 · 待审批</strong>
            <Button {...args} onClick={() => show(true)} />
          </>
        )}
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '返回列表' }))
    await expect(canvas.getByText('任务列表 · 2 项')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: '查看支付回调任务' }))
    await expect(canvas.getByRole('button', { name: '返回列表' })).toHaveFocus()
  },
}
export const Quiet: Story = {
  name: '低强调',
  args: { children: '查看全部', variant: 'quiet', size: 'sm' },
  render: (args) => {
    const [all, show] = useState(false)
    return (
      <div style={sampleStack}>
        <span>回归测试摘要</span>
        {all && <span>运行日志 · 缓存失效补丁</span>}
        <div>
          <Button {...args} aria-expanded={all} onClick={() => show(!all)}>
            {all ? '收起' : args.children}
          </Button>
        </div>
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '查看全部' }))
    await expect(canvas.getByText(/缓存失效补丁/)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: '收起' }))
  },
}
export const Danger: Story = {
  name: '危险操作',
  args: { children: '中止任务', variant: 'danger' },
  render: (args) => {
    const [open, show] = useState(false)
    const [stopped, stop] = useState(false)
    const cancel = useRef<HTMLButtonElement>(null)
    return (
      <div style={sampleStack}>
        <div>
          {stopped ? (
            <Button onClick={() => stop(false)}>恢复示例</Button>
          ) : (
            <Button
              type={args.type}
              variant={args.variant}
              size={args.size}
              loading={args.loading}
              disabled={args.disabled}
              aria-haspopup="dialog"
              onClick={() => show(true)}
            >
              {args.children}
            </Button>
          )}
        </div>
        {stopped && <Message>已中止 web-console 的测试任务。</Message>}
        <Dialog
          title="中止本次运行？"
          description="web-console · 预发布。已写入的变更不会自动撤回。"
          initialFocus={cancel}
          open={open}
          onClose={() => show(false)}
          footer={
            <>
              <Button ref={cancel} variant="quiet" onClick={() => show(false)}>
                取消
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  show(false)
                  stop(true)
                }}
              >
                确认中止
              </Button>
            </>
          }
        />
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: '中止任务' })
    await userEvent.click(trigger)
    const cancel = canvas.getByRole('button', { name: '取消' })
    await expect(cancel).toHaveFocus()
    await userEvent.click(cancel)
    await expect(canvas.queryByRole('status')).toBeNull()
    await expect(trigger).toHaveFocus()
    await userEvent.click(trigger)
    const confirm = canvas.getByRole('button', { name: '确认中止' })
    await expect(confirm).toHaveAttribute('data-variant', 'danger')
    await userEvent.click(confirm)
    await expect(canvas.getByRole('status')).toHaveTextContent('已中止')
    const reset = canvas.getByRole('button', { name: '恢复示例' })
    await expect(reset).not.toHaveAttribute('data-variant', 'danger')
    await expect(reset).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('button', { name: '中止任务' })).toHaveFocus()
    await expect(canvas.queryByRole('status')).toBeNull()
  },
}
export const Loading: Story = {
  name: '提交中',
  parameters: { controls: { disable: true } },
  args: { children: '提交审核', loading: true, onClick: fn() },
  play: async ({ canvas, userEvent, args }) => {
    const button = canvas.getByRole('button', { name: '提交审核' })
    await expect(button).toHaveAttribute('aria-busy', 'true')
    await userEvent.click(button)
    await expect(args.onClick).not.toHaveBeenCalled()
  },
}
export const Disabled: Story = {
  name: '权限不足',
  argTypes: { disabled: { control: false } },
  args: { children: '新增路由', disabled: true },
  render: (args) => (
    <div style={sampleRow}>
      <Button {...args} aria-describedby="reason" />
      <span id="reason">仅管理员和所有者可新增路由。</span>
    </div>
  ),
}
export const Hierarchy: Story = {
  name: '同一操作区',
  parameters: { controls: { disable: true } },
  render: () => {
    const [draft, edit] = useState('payments-canary')
    const [saved, save] = useState(draft)
    const [result, report] = useState('')
    const [submitted, submit] = useState(false)
    return (
      <div style={sampleStack}>
        <Field
          label="路由草稿"
          value={draft}
          readOnly={submitted}
          onChange={(e) => {
            edit(e.currentTarget.value)
            report('')
          }}
        />
        <div style={sampleRow}>
          <Button
            variant="quiet"
            onClick={() => {
              edit(saved)
              submit(false)
              report(submitted ? '已开始新草稿。' : '已恢复上次保存的内容。')
            }}
          >
            {submitted ? '另建草稿' : '取消'}
          </Button>
          <Button
            disabled={submitted || !draft.trim()}
            onClick={() => {
              save(draft)
              report('已保存草稿 · ' + draft)
            }}
          >
            保存草稿
          </Button>
          <Button
            variant="primary"
            disabled={!draft.trim()}
            aria-disabled={submitted}
            onClick={() => {
              submit(true)
              report('已提交 ' + draft + '，等待审核，当前路由保持不变。')
            }}
          >
            提交审核
          </Button>
        </div>
        {result && <Message>{result}</Message>}
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '保存草稿' }))
    await expect(canvas.getByRole('status')).toHaveTextContent('已保存草稿')
    await userEvent.click(canvas.getByRole('button', { name: '提交审核' }))
    await expect(canvas.getByRole('status')).toHaveTextContent('等待审核')
  },
}
