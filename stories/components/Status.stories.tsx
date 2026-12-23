import { samplePanel, sampleRow } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Status } from '../../src/system'
import { guidance } from '../guidance'
import { statusText, type RunStatus } from '../../src/system'

/** 结合短标签与状态点表达当前事实。 */
const meta = {
  id: 'kijun-status',
  title: 'Kijun 专用/Status 状态标识',
  component: Status,
  tags: ['autodocs'],
  parameters: guidance('Status'),
  args: { status: 'waiting_approval', label: '' },
  argTypes: { status: { control: 'select', options: Object.keys(statusText) }, tone: { control: false } },
} satisfies Meta<typeof Status>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { name: '运行状态' }
export const Lifecycle: Story = {
  name: '全部运行状态',
  render: () => (
    <div style={samplePanel}>
      <div style={sampleRow}>
        {(Object.keys(statusText) as RunStatus[]).map((s) => (
          <Status status={s} key={s} />
        ))}
      </div>
    </div>
  ),
}
export const Resources: Story = {
  name: '后台路由',
  render: () => (
    <div style={sampleRow}>
      <Status label="正常" tone="positive" />
      <Status label="降级" tone="waiting" />
      <Status label="仅备用" tone="neutral" />
    </div>
  ),
}
