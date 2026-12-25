import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor } from 'storybook/test'
import * as patterns from '../examples/Compositions'
const meta = {
  id: 'compose',
  title: '业务模式/高级组合',
  tags: ['!manifest'],
  parameters: { controls: { disable: true }, surface: 'recipe' },
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const ConsoleLayout: Story = {
  name: '后台布局',
  render: () => <patterns.ConsoleLayout />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('radio', { name: '项目' }))
    await expect(canvas.getByText('payments-api')).toBeVisible()
    await expect(canvas.getByText('预发布')).toBeVisible()
  },
}
export const PolicyForm: Story = {
  name: '策略表单',
  render: () => <patterns.PolicyForm />,
  play: async ({ canvas, userEvent }) => {
    const route = canvas.getByRole('textbox')
    await userEvent.clear(route)
    await userEvent.type(route, 'BadRoute')
    await expect(route).toBeInvalid()
    await userEvent.clear(route)
    await userEvent.type(route, 'payments-')
    await expect(route).toBeInvalid()
    await userEvent.clear(route)
    await userEvent.type(route, 'payments-canary')
    await expect(route).toBeValid()
    const field = canvas.getByRole('spinbutton')
    await userEvent.clear(field)
    await userEvent.type(field, '110')
    await expect(field).toBeInvalid()
    await userEvent.clear(field)
    await userEvent.type(field, '25')
    await userEvent.click(canvas.getByRole('button', { name: '保存分流草稿' }))
    await expect(canvas.getByText(/主路由 75%/)).toBeVisible()
    for (const weight of [71, 43, 42]) {
      await userEvent.clear(field)
      await userEvent.type(field, String(weight))
      await expect(canvas.queryByText('已保存草稿')).toBeNull()
      const remaining = 100 - weight + '%'
      await expect(canvas.getByText(remaining)).toBeVisible()
      await userEvent.click(canvas.getByRole('button', { name: '保存分流草稿' }))
      await expect(canvas.getByText(new RegExp('主路由 ' + remaining))).toBeVisible()
    }
  },
}
export const QueryTable: Story = {
  name: '查询表格',
  render: () => <patterns.QueryTableExample />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '下一页' }))
    await expect(canvas.getByRole('button', { name: '第 2 页' })).toHaveFocus()
    await userEvent.type(canvas.getByRole('searchbox'), 'missing')
    await userEvent.click(canvas.getByRole('button', { name: '清空查询' }))
    await expect(canvas.getByRole('searchbox')).toHaveFocus()
    await userEvent.type(canvas.getByRole('searchbox'), 'payments')
    await expect(canvas.getAllByRole('rowheader')).toHaveLength(2)
    await userEvent.click(canvas.getByRole('button', { name: /延迟/ }))
    await expect(canvas.getAllByRole('rowheader')[0]).toHaveTextContent('payments-api')
  },
}
export const ResourceDetails: Story = {
  name: '资源详情',
  render: () => <patterns.ResourceDetails />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'))
    await expect(canvas.getByText(/v11 ·/)).toBeVisible()
    await expect(canvas.getByText('85%')).toBeVisible()
  },
}
export const ArtifactList: Story = {
  name: '产物清单',
  render: () => <patterns.ArtifactList />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('radio', { name: '补丁' }))
    const btn = canvas.getByRole('button', { name: '查看缓存失效补丁' })
    await userEvent.click(btn)
    await expect(canvas.getByRole('dialog')).toHaveTextContent('涉及 2 个文件')
    await userEvent.keyboard('{Escape}')
    await expect(btn).toHaveFocus()
  },
}
export const EditableTable: Story = {
  name: '行内编辑',
  render: () => <patterns.EditableTable />,
  play: async ({ canvas, userEvent }) => {
    const entry = () => canvas.getByRole('button', { name: '编辑 payments-api' })
    await userEvent.click(entry())
    const input = canvas.getByRole('spinbutton')
    await userEvent.clear(input)
    await userEvent.type(input, '99')
    await expect(canvas.getByRole('button', { name: '保存' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(entry()).toHaveFocus())
    await expect(canvas.getByText('4')).toBeVisible()
    await userEvent.click(entry())
    await userEvent.clear(canvas.getByRole('spinbutton'))
    await userEvent.type(canvas.getByRole('spinbutton'), '6')
    await userEvent.click(canvas.getByRole('button', { name: '保存' }))
    await expect(canvas.getByRole('status')).toHaveTextContent('已保存为 6')
  },
}
