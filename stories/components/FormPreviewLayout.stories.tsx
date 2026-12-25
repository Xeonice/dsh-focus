import type { Meta, StoryObj } from '@storybook/react-vite'
import { Dialog, FormPreviewLayout, Field, Card, Notice, ChangeSummary, Button } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fn, waitFor } from 'storybook/test'
import { useRef, useState } from 'react'
const meta = {
  id: 'kijun-formpreviewlayout',
  title: 'Kijun 专用/FormPreviewLayout 表单预览',
  component: FormPreviewLayout,
  tags: ['autodocs'],
  parameters: guidance('FormPreviewLayout'),
  args: {
    label: '调整副本',
    submitLabel: '保存配置',
    onSubmit: fn(),
    children: <Field label="副本数" name="replicas" />,
    preview: <p>调整后将逐个启动实例。</p>,
  },
} satisfies Meta<typeof FormPreviewLayout>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '输入、预览和取消',
  render: (args) => {
    const [draft, edit] = useState('2')
    const [saved, save] = useState('2')
    const [message, report] = useState('')
    return (
      <FormPreviewLayout
        {...args}
        preview={
          <Card title="修改预览" headingLevel={2}>
            <ChangeSummary
              caption="调整记录"
              hideCaption
              rows={[{ label: '副本', from: saved, to: draft }]}
            />
          </Card>
        }
        onCancel={() => report('已取消，草稿保留')}
        onSubmit={(data) => {
          save(String(data.get('replicas')))
          report('已保存')
        }}
      >
        <Field
          name="replicas"
          required
          label="副本数"
          value={draft}
          onChange={(event) => edit(event.target.value)}
        />
        {message && <Notice live="polite" title={message} />}
      </FormPreviewLayout>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('textbox')
    await userEvent.clear(input)
    await userEvent.click(canvas.getByRole('button', { name: '保存配置' }))
    await expect(input).toHaveFocus()
    await userEvent.type(input, '3')
    await userEvent.click(canvas.getByRole('button', { name: '取消' }))
    await expect(input).toHaveValue('3')
    await expect(canvas.getByText('已取消，草稿保留')).toBeVisible()
    await expect(canvas.getByRole('cell', { name: '2' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: '保存配置' }))
    await expect(canvas.getAllByRole('cell', { name: '3' })).toHaveLength(2)
  },
}
export const ServerError: Story = {
  name: '服务端字段错误',
  render: () => {
    const [invalid, setInvalid] = useState(false)
    return (
      <FormPreviewLayout
        label="新增路由"
        submitLabel="提交路由"
        preview={<p>使用当前名称创建路由。</p>}
        errorField={invalid ? 'name' : undefined}
        onSubmit={() => setInvalid(true)}
      >
        <Field
          name="name"
          label="路由名称"
          defaultValue="primary"
          error={invalid ? '该名称已存在，请更换名称。' : undefined}
          onChange={() => setInvalid(false)}
        />
      </FormPreviewLayout>
    )
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'))
    await expect(canvas.getByRole('textbox')).toHaveFocus()
    await expect(canvas.getByText(/该名称已存在/)).toBeVisible()
  },
}
export const Busy: Story = {
  name: '请求锁定与失败恢复',
  render: () => {
    const finish = useRef<(() => void) | null>(null)
    const [requests, count] = useState(0)
    return (
      <>
        <FormPreviewLayout
          label="配额配置"
          preview={<p>提交次数 {requests}</p>}
          submitLabel="保存配置"
          onCancel={() => count(0)}
          onSubmit={() => {
            count((value) => value + 1)
            return new Promise<void>((_, reject) => {
              finish.current = () => reject(new Error('网络中断'))
            })
          }}
        >
          <Field name="limit" label="配置上限" defaultValue="100" />
        </FormPreviewLayout>
        <Button onClick={() => finish.current?.()}>模拟接口失败</Button>
      </>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const save = canvas.getByRole('button', { name: '保存配置' })
    await userEvent.click(save)
    await expect(save).toHaveAttribute('aria-disabled', 'true')
    await expect(save).toHaveAttribute('aria-busy', 'true')
    await userEvent.click(save)
    await expect(canvas.getByRole('button', { name: '取消' })).toBeDisabled()
    const input = canvas.getByRole('textbox')
    input.focus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByText(/提交次数 1/)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: '模拟接口失败' }))
    await expect(await canvas.findByText('提交失败')).toBeVisible()
    await expect(save).not.toHaveAttribute('aria-disabled', 'true')
    await expect(save).not.toHaveAttribute('aria-busy', 'true')
    await expect(input).toHaveValue('100')
  },
}

export const Confirm: Story = {
  name: '提交前确认与还焦',
  render: (args) => {
    const [open, show] = useState(false)
    const [name, edit] = useState('3')
    const [saved, save] = useState('2')
    return (
      <>
        <FormPreviewLayout
          {...args}
          submitOpensDialog
          submitLabel="核对调整"
          onSubmit={() => show(true)}
          preview={<ChangeSummary caption="副本变更" rows={[{ label: '副本数', from: saved, to: name }]} />}
        >
          <Field
            type="number"
            min={1}
            required
            name="replicas"
            label="副本数"
            value={name}
            onChange={(e) => edit(e.target.value)}
          />
        </FormPreviewLayout>
        <Dialog
          title="确认调整副本？"
          open={open}
          onClose={() => show(false)}
          footer={
            <>
              <Button onClick={() => show(false)}>取消</Button>
              <Button
                variant="primary"
                onClick={() => {
                  save(name)
                  show(false)
                }}
              >
                应用调整
              </Button>
            </>
          }
        >
          将副本数从 {saved} 调整为 {name}。
        </Dialog>
      </>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: '核对调整' })
    await expect(button).toHaveAttribute('aria-haspopup', 'dialog')
    await userEvent.click(button)
    await waitFor(() => expect(canvas.getByRole('dialog')).toBeVisible())
    await userEvent.click(canvas.getByRole('button', { name: '取消' }))
    await expect(button).toHaveFocus()
    await expect(canvas.getByRole('spinbutton')).toHaveValue(3)
  },
}
