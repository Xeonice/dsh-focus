import type { Meta, StoryObj } from '@storybook/react-vite'
import { EvidenceBlock } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

const meta = {
  id: 'kijun-evidenceblock',
  title: 'Kijun 专用/EvidenceBlock 证据区',
  component: EvidenceBlock,
  tags: ['autodocs'],
  parameters: guidance('EvidenceBlock'),
  args: { title: '校验结果', text: '前置校验完成。\n32 项检查全部通过。' },
} satisfies Meta<typeof EvidenceBlock>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '只读检查结果',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: '复制校验结果' })).toBeVisible()
  },
}
export const LongLog: Story = {
  name: '键盘阅读长日志',
  args: {
    title: '部署日志',
    format: 'log',
    text: Array.from(
      { length: 80 },
      (_, i) => String(i + 1).padStart(3, '0') + '  build  ' + 'processing/'.repeat(16) + 'done',
    ).join('\n'),
  },
  play: async ({ canvasElement }) => {
    const pre = canvasElement.querySelector('pre')!
    await expect(pre.tabIndex).toBe(0)
    await expect(pre.scrollHeight).toBeGreaterThan(pre.clientHeight)
    pre.focus()
    await expect(pre).toHaveFocus()
  },
}
export const Difference: Story = {
  name: '字段差异',
  args: { title: '部署策略', text: '-replicas: 2\n+replicas: 4', format: 'diff', lineNumbers: true },
}
export const CopyFailed: Story = {
  name: '复制权限不足',
  args: {
    onCopy: async () => {
      throw new Error('复制受限')
    },
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '复制校验结果' }))
    await expect(await canvas.findByText(/复制失败/)).toBeVisible()
  },
}
