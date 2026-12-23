import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tooltip } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 用一句补充说明解释不常见的指标或术语。 */
const meta = {
  id: 'kijun-tooltip',
  title: '数据展示/Tooltip 文字提示',
  component: Tooltip,
  tags: ['autodocs'],
  parameters: guidance('Tooltip'),
  args: { label: '已结算运行的定义', content: '只计入已完成计费的运行。' },
} satisfies Meta<typeof Tooltip>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const help = canvas.getByRole('button')
    await userEvent.tab()
    if (document.activeElement !== help) await userEvent.click(help)
    await expect(canvas.getByRole('tooltip')).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await expect(canvas.queryByRole('tooltip')).toBeNull()
  },
}
export const Alternative: Story = {
  name: '长说明换行',
  args: { label: '延迟口径', content: 'P95 表示 95% 的请求在该时长内结束，采样范围为过去 24 小时。' },
}
