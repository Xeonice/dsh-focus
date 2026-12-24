import type { Meta, StoryObj } from '@storybook/react-vite'
import { InboxScreen } from './InboxScreen'

const meta = {
  title: '项目/任务收件箱',
  id: 'workspace-inbox',
  component: InboxScreen,
  parameters: { layout: 'fullscreen', controls: { disable: true } },
  args: { previewMode: 'light' },
} satisfies Meta<typeof InboxScreen>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '浅色',
  play: async ({ canvas, userEvent }) => {
    const [first, next] = canvas.getAllByRole('button').filter((el) => el.hasAttribute('data-id'))
    first.focus()
    await userEvent.keyboard('{ArrowDown}')
    await canvas.findByText('run_017')
    if (next !== document.activeElement || next.getAttribute('aria-pressed') !== 'true')
      throw Error('队列切换后焦点或选择错误')
    await userEvent.keyboard('{ArrowUp}')
    await canvas.findByText('run_018')
  },
}
export const Dark: Story = { name: '深色', args: { previewMode: 'dark' } }
export const Failed: Story = { name: '失败任务', args: { initialProject: 'auth-service' } }
export const Empty: Story = {
  name: '空项目',
  args: { initialProject: 'docs-site' },
  play: async ({ canvas }) => {
    await canvas.findByText('没有匹配的任务')
    if (
      !canvas.getByRole('button', { name: '清除筛选' }) ||
      canvas.queryByRole('button', { name: '审查请求' })
    )
      throw Error('空项目必须提供恢复路径且不能提交审批')
  },
}
