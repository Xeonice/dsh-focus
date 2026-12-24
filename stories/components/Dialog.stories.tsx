import { sampleStack } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Dialog } from '../../src/system'
import { guidance } from '../guidance'
import { useEffect, useRef, useState } from 'react'
import { Button, Field, Notice, TextArea, type DialogProps } from '../../src/system'
import { fn, expect, waitFor } from 'storybook/test'

/** 中断当前操作，要求用户确认一个已知后果的选择。 */
const meta = {
  id: 'kijun-dialog',
  title: '反馈/Dialog 确认对话框',
  component: Dialog,
  tags: ['autodocs'],
  parameters: guidance('Dialog'),
  args: {
    title: '中止本次运行？',
    description: '停止 web-console 的首屏优化任务。已写入的变更不会自动撤回。',
    open: false,
    dismissOnBackdrop: true,
    closeLabel: '关闭',
    onClose: fn(),
    busy: false,
  },
  argTypes: {
    initialFocus: { control: false },
    children: { control: false },
    footer: { control: false },
    busy: { control: false },
    open: { control: false },
  },
} satisfies Meta<typeof Dialog>
export default meta
type Story = StoryObj<typeof meta>

function ConfirmRun({ verify = false, ...args }: DialogProps & { verify?: boolean }) {
  const [open, set] = useState(args.open)
  const [word, input] = useState('')
  const [stopped, stop] = useState(false)
  const before = useRef(stopped)
  const nextAction = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (stopped !== before.current) nextAction.current?.focus()
    before.current = stopped
  }, [stopped])
  const cancel = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    set(args.open)
  }, [args.open])
  function close() {
    input('')
    set(false)
    args.onClose()
  }
  return (
    <div style={sampleStack}>
      {stopped ? (
        <>
          <Notice title="任务已中止" tone="success" live="polite">
            示例数据已更新。
          </Notice>
          <Button ref={nextAction} onClick={() => stop(false)}>
            重置示例
          </Button>
        </>
      ) : (
        <div>
          <Button ref={nextAction} aria-haspopup="dialog" onClick={() => set(true)}>
            中止任务
          </Button>
        </div>
      )}
      <Dialog
        {...args}
        open={open}
        initialFocus={cancel}
        onClose={close}
        footer={
          <>
            <Button ref={cancel} variant="quiet" disabled={args.busy} onClick={close}>
              取消
            </Button>
            <Button
              variant="danger"
              loading={args.busy}
              disabled={verify && word !== 'web-console'}
              onClick={() => {
                close()
                stop(true)
              }}
            >
              确认中止
            </Button>
          </>
        }
      >
        {verify && (
          <Field
            label="输入 web-console 确认"
            value={word}
            onChange={(e) => input(e.target.value)}
            disabled={args.busy}
            autoComplete="off"
          />
        )}
      </Dialog>
    </div>
  )
}

export const Default: Story = {
  name: '确认与取消',
  render: (args) => <ConfirmRun {...args} />,
  play: async ({ canvas, userEvent, args }) => {
    const start = canvas.getByRole('button', { name: '中止任务' })
    await userEvent.click(start)
    const cancel = await canvas.findByRole('button', { name: '取消' })
    await waitFor(() => expect(cancel).toHaveFocus())
    const panel = canvas.getByRole('dialog')
    await userEvent.pointer({ keys: '[MouseLeft]', target: panel, coords: { clientX: 2, clientY: 2 } })
    if (args.dismissOnBackdrop !== false) {
      await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull())
      await expect(start).toHaveFocus()
      await userEvent.click(start)
    } else await expect(panel).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull())
    await expect(start).toHaveFocus()
  },
}
export const Typed: Story = {
  name: '核对目标后解锁',
  render: (args) => <ConfirmRun {...args} verify />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '中止任务' }))
    const input = await canvas.findByRole('textbox')
    const action = canvas.getByRole('button', { name: '确认中止' })
    await expect(action).toBeDisabled()
    await userEvent.type(input, 'web-console')
    await expect(action).toBeEnabled()
    await userEvent.click(canvas.getByRole('button', { name: '取消' }))
    await userEvent.click(canvas.getByRole('button', { name: '中止任务' }))
    await expect(canvas.getByRole('textbox')).toHaveValue('')
    const next = canvas.getByRole('button', { name: '确认中止' })
    await expect(next).toBeDisabled()
    await userEvent.type(canvas.getByRole('textbox'), 'web-console')
    await userEvent.click(next)
    const reset = canvas.getByRole('button', { name: '重置示例' })
    await waitFor(() => expect(reset).toHaveFocus())
    await userEvent.click(reset)
    await waitFor(() => expect(canvas.getByRole('button', { name: '中止任务' })).toHaveFocus())
  },
}
export const Busy: Story = {
  name: '提交与反馈',
  render: (args) => {
    const [active, set] = useState(false)
    const [done, finish] = useState(false)
    const [busy, wait] = useState(false)
    useEffect(() => {
      if (!busy) return
      const t = window.setTimeout(() => {
        set(false)
        wait(false)
        finish(true)
      }, 1600)
      return () => clearTimeout(t)
    }, [busy])
    return (
      <div style={sampleStack}>
        {done && (
          <Notice title="变更已提交" live="polite" tone="success">
            正在等待另一位管理员审核。
          </Notice>
        )}
        <div>
          <Button
            aria-haspopup="dialog"
            onClick={() => {
              finish(false)
              set(true)
            }}
          >
            提交审核
          </Button>
        </div>
        <Dialog
          {...args}
          title="提交变更审核"
          description="auth-eval 主集群权重由 65% 调至 35%。审核通过前，当前版本继续服务。"
          open={active}
          busy={busy}
          onClose={() => set(false)}
          footer={
            <>
              <Button onClick={() => set(false)} disabled={busy}>
                取消
              </Button>
              <Button variant="primary" loading={busy} onClick={() => wait(true)}>
                提交申请
              </Button>
            </>
          }
        />
      </div>
    )
  },
}

export const Draft: Story = {
  name: '保留未提交的原因',
  args: {
    title: '填写审批原因',
    description: '关闭后保留本次请求的草稿。批准后仍需等待执行。',
    dismissOnBackdrop: false,
  },
  render: (args) => {
    const [open, setOpen] = useState(false)
    // 受控状态属于本次请求。业务接入时按身份、项目、环境、请求与版本隔离。
    const [reason, setReason] = useState('')
    const [approved, setApproved] = useState(false)
    const close = () => {
      setOpen(false)
      args.onClose()
    }
    return (
      <div style={sampleStack}>
        <div>
          <Button
            aria-haspopup={approved ? undefined : 'dialog'}
            onClick={() => (approved ? setApproved(false) : setOpen(true))}
          >
            {approved ? '重置审批示例' : '填写审批原因'}
          </Button>
        </div>
        {approved && (
          <Notice tone="success" title="已批准，等待执行" live="polite">
            示例未触发实际执行。
          </Notice>
        )}
        <Dialog
          {...args}
          open={open}
          onClose={close}
          footer={
            <>
              <Button disabled={args.busy} onClick={close}>
                取消
              </Button>
              <Button
                variant="primary"
                disabled={!reason.trim() || args.busy}
                onClick={() => {
                  // 仅模拟批准已成功的回执。失败或结果未知时保留草稿。
                  setApproved(true)
                  setReason('')
                  close()
                }}
              >
                批准请求
              </Button>
            </>
          }
        >
          <TextArea
            label="审批原因"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={args.busy}
          />
        </Dialog>
      </div>
    )
  },
  play: async ({ canvas, userEvent, args }) => {
    const start = canvas.getByRole('button', { name: '填写审批原因' })
    await userEvent.click(start)
    await expect(canvas.getByRole('button', { name: '批准请求' })).toBeDisabled()
    await userEvent.type(canvas.getByRole('textbox'), '已核对范围')
    const panel = canvas.getByRole('dialog')
    if (!args.dismissOnBackdrop) {
      await userEvent.pointer({ keys: '[MouseLeft]', target: panel, coords: { clientX: 2, clientY: 2 } })
      await expect(panel).toBeVisible()
    }
    for (const action of ['取消', 'Esc', '关闭']) {
      if (action === 'Esc') await userEvent.keyboard('{Escape}')
      else await userEvent.click(canvas.getByRole('button', { name: action }))
      await waitFor(() => expect(start).toHaveFocus())
      await expect(canvas.queryByText('已批准，等待执行')).toBeNull()
      await userEvent.click(start)
      await expect(canvas.getByRole('textbox')).toHaveValue('已核对范围')
    }
    await userEvent.click(canvas.getByRole('button', { name: '批准请求' }))
    await expect(canvas.getByText('已批准，等待执行')).toBeVisible()
    const reset = canvas.getByRole('button', { name: '重置审批示例' })
    await waitFor(() => expect(reset).toHaveFocus())
    await userEvent.click(reset)
    await userEvent.click(start)
    await expect(canvas.getByRole('textbox')).toHaveValue('')
    await userEvent.click(canvas.getByRole('button', { name: '取消' }))
  },
}
