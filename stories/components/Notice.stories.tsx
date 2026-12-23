import { sampleCode } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Notice } from '../../src/system'
import { guidance } from '../guidance'

/** 就近解释系统事件对当前对象的影响，并给出处理动作。 */
const meta = {
  id: 'kijun-notice',
  title: '反馈/Notice 行内提示',
  component: Notice,
  tags: ['autodocs'],
  parameters: guidance('Notice'),
  args: {
    title: '变更正在审核',
    children: '审核通过前，生产流量继续按 v12 分配。',
    tone: 'info',
    live: 'off',
  },
  argTypes: {
    tone: { control: 'inline-radio', options: ['info', 'warning', 'success', 'error'] },
    children: { control: 'text' },
    live: { control: 'select', options: ['off', 'polite', 'assertive'] },
  },
  decorators: [
    (Story) => (
      <div style={sampleCode}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Notice>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { name: '说明' }
export const Warning: Story = {
  name: '告警',
  args: {
    title: '已触发自动分流',
    tone: 'warning',
    children: '过去 5 分钟平均延迟超过 2,000 ms，备用集群正在承接 35% 的请求。',
  },
}
export const Success: Story = {
  name: '操作结果',
  args: { title: '路由已更新', tone: 'success', live: 'polite', children: 'v13 已生效，主集群权重为 35%。' },
}
export const Error: Story = {
  name: '提交失败',
  args: {
    title: '路由版本已变化',
    tone: 'error',
    live: 'assertive',
    children: '本次修改未生效。请先核对最新版本，再重新提交。',
  },
}
