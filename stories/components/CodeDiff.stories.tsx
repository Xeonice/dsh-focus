import type { Meta, StoryObj } from '@storybook/react-vite'
import { CodeDiff } from '../../src/system'
import { guidance } from '../guidance'
import { routeDiff, sampleCode } from '../fixtures'
import { expect } from 'storybook/test'

/** 为审批、执行产物和审计提供可追溯的前后对照。 */
const meta = {
  id: 'kijun-codediff',
  title: 'Kijun 专用/CodeDiff 代码差异',
  component: CodeDiff,
  tags: ['autodocs'],
  parameters: guidance('CodeDiff'),
  args: { label: 'auth-eval · 主备权重', lines: routeDiff },
  decorators: [
    (Story) => (
      <div style={sampleCode}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CodeDiff>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { name: '配置前后值' }
export const LongLine: Story = {
  name: '长文本与敏感字段',
  args: {
    label: '连接配置 · 已脱敏',
    lines: [
      { kind: 'context', text: 'service: payments-api' },
      { kind: 'remove', text: 'access_token: [已隐藏]' },
      { kind: 'add', text: 'access_token: [已隐藏]' },
      {
        kind: 'add',
        text: 'allowed_events: [payment.confirmed, payment.succeeded, payment.cancelled, invoice.updated, invoice.settled, account.updated]',
      },
    ],
  },
}
export const Literal: Story = {
  name: '按纯文本显示',
  args: {
    label: 'WebButton.tsx',
    lines: [
      { kind: 'remove', text: '<button>确定</button>' },
      { kind: 'add', text: '<button>提交审核</button>' },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).toBeNull()
    await expect(canvas.getByText('<button>提交审核</button>')).toBeVisible()
  },
}
