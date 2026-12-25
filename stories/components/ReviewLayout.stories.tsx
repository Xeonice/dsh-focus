import type { Meta, StoryObj } from '@storybook/react-vite'
import { ReviewLayout, Button, EvidenceBlock, Dialog, Notice } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fn, waitFor } from 'storybook/test'
import { useState } from 'react'
const meta = {
  id: 'kijun-reviewlayout',
  title: 'Kijun 专用/ReviewLayout 审阅布局',
  component: ReviewLayout,
  tags: ['autodocs'],
  parameters: guidance('ReviewLayout'),
  args: {
    label: '部署审核',
    items: [
      { id: 'canary', title: '预发布验证', summary: '核对实例与配置', href: '#canary' },
      { id: 'rollout', title: '更新主集群', summary: '扩大到全部实例', href: '#rollout' },
    ],
    value: 'canary',
    onChange: fn(),
    children: '待核对的部署信息',
  },
} satisfies Meta<typeof ReviewLayout>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '确认与回执还焦',
  render: (args) => {
    const [id, choose] = useState(args.value)
    const [open, show] = useState(false)
    const [done, save] = useState<string[]>([])
    const item = args.items.find((row) => row.id === id)
    if (!item)
      return (
        <ReviewLayout {...args} value={id} onChange={choose}>
          {null}
        </ReviewLayout>
      )
    const checked = done.includes(item.id)
    return (
      <>
        <ReviewLayout
          {...args}
          value={id}
          onChange={choose}
          result={checked && <Notice title="已核对本次部署" live="polite" />}
          actions={
            !checked && (
              <Button variant="primary" aria-haspopup="dialog" onClick={() => show(true)}>
                记录核对结果
              </Button>
            )
          }
        >
          <EvidenceBlock
            title={item.title}
            text={item.id === 'canary' ? '预发布环境 · 2 个实例' : '生产环境 · 12 个实例'}
          />
        </ReviewLayout>
        <Dialog
          open={open}
          title="确认记录核对结果？"
          onClose={() => show(false)}
          footer={
            <>
              <Button onClick={() => show(false)}>返回</Button>
              <Button
                onClick={() => {
                  save([...done, item.id])
                  show(false)
                }}
              >
                确认记录
              </Button>
            </>
          }
        >
          已核对{item.title}。此次记录不会执行部署。
        </Dialog>
      </>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: '记录核对结果' })
    const sheet = canvas.getByRole('article').getBoundingClientRect()
    const action = button.getBoundingClientRect()
    await expect(sheet.bottom - action.bottom).toBeGreaterThanOrEqual(12)
    await expect(sheet.right - action.right).toBeGreaterThanOrEqual(12)
    await userEvent.click(button)
    await userEvent.keyboard('{Escape}')
    await expect(button).toHaveFocus()
    await userEvent.click(button)
    await userEvent.click(canvas.getByRole('button', { name: '确认记录' }))
    await waitFor(() => expect(canvas.getByRole('region', { name: '处理结果' })).toHaveFocus())
    await expect(canvas.queryByRole('button', { name: '记录核对结果' })).toBeNull()
  },
}
export const ReadOnly: Story = {
  name: '窄屏只读审阅',
  render: (args) => {
    const [id, choose] = useState(args.value)
    const item = args.items.find((row) => row.id === id)
    if (!item)
      return (
        <ReviewLayout {...args} value={id} onChange={choose}>
          {null}
        </ReviewLayout>
      )
    return (
      <div style={{ width: 'min(100%, 380px)' }}>
        <ReviewLayout {...args} value={id} onChange={choose}>
          <EvidenceBlock
            title={item.title}
            text={item.id === 'canary' ? '预发布记录' : '生产部署记录'}
            copyable={false}
          />
        </ReviewLayout>
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: /选择记录/ })
    await userEvent.click(trigger)
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await expect(trigger).toHaveFocus()
    await expect(canvas.getByText('生产部署记录')).toBeVisible()
    await expect(canvas.getAllByRole('button')).toHaveLength(1)
  },
}

export const Unselected: Story = {
  name: '失效选择不展示旧证据',
  args: { value: 'gone' },
  render: (args) => {
    const [id, select] = useState(args.value)
    return (
      <ReviewLayout {...args} value={id} onChange={select}>
        当前证据 {id}
      </ReviewLayout>
    )
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('请选择一条记录')).toBeVisible()
    await expect(canvas.queryByText(/当前证据/)).toBeNull()
    const link = canvas.queryByRole('link', { name: /预发布验证/ })
    if (link) await userEvent.click(link)
    else {
      await userEvent.click(canvas.getByRole('button', { name: '选择记录' }))
      await userEvent.keyboard('{Home}{Enter}')
    }
    await expect(await canvas.findByText('当前证据 canary')).toBeVisible()
  },
}
export const Empty: Story = {
  name: '暂无记录',
  args: { items: [] },
  render: (args) => {
    const [value, choose] = useState<string>()
    return (
      <ReviewLayout {...args} value={value} onChange={choose}>
        {null}
      </ReviewLayout>
    )
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('没有待审阅的记录')).toBeVisible()
    await expect(canvas.queryByText('待核对的部署信息')).toBeNull()
  },
}
