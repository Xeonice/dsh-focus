import type { Meta, StoryObj } from '@storybook/react-vite'
import { Result } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在一个完整流程结束时说明最终结论和下一步。 */
const meta = {
  id: 'kijun-result',
  title: '反馈/Result 结果',
  component: Result,
  tags: ['autodocs'],
  parameters: guidance('Result'),
  args: { title: '分流规则已保存', tone: 'success', children: '应用到预发布环境，生产流量保持不变。' },
} satisfies Meta<typeof Result>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByText('分流规则已保存')).toBeVisible()
  },
}
export const Alternative: Story = {
  name: '发布未完成',
  args: { title: '发布未完成', tone: 'error', children: '有一条策略尚未通过审核，请返回审批列表核对。' },
}
