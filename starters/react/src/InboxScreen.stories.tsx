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

export const Default: Story = { name: '浅色' }
export const Dark: Story = { name: '深色', args: { previewMode: 'dark' } }
export const Failed: Story = { name: '失败任务', args: { initialProject: 'auth-service' } }
export const Empty: Story = { name: '空项目', args: { initialProject: 'docs-site' } }
