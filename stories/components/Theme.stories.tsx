import { samplePanel, sampleRow } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect } from 'storybook/test'
import { Theme, Dialog } from '../../src/system'
import { guidance } from '../guidance'
import { type ThemeProps, Status, Button } from '../../src/system'

/** 让同一组件树使用一套明确的浅色或深色语义值。 */
const meta = {
  id: 'focus-theme',
  title: 'Focus 专用/Theme 主题容器',
  component: Theme,
  tags: ['autodocs'],
  parameters: guidance('Theme'),
  args: { mode: 'light', children: '项目 · payments-api' },
  argTypes: { mode: { options: ['light', 'dark'], control: 'radio' }, children: { control: 'text' } },
} satisfies Meta<typeof Theme>
export default meta
type Story = StoryObj<typeof meta>

function Sample({ mode, children }: ThemeProps) {
  const [open, show] = useState(false)
  return (
    <Theme mode={mode} style={samplePanel}>
      <div style={sampleRow}>
        <b>{children}</b>
        <Status status="waiting_approval" />
      </div>
      <h2 style={{ fontWeight: 'var(--ah-weight-semibold)', fontSize: 'var(--ah-type-section)', margin: 0 }}>
        修复支付回调的幂等性问题
      </h2>
      <span>准备在生产库为回调事件创建唯一索引。</span>
      <div>
        <Button variant="primary" onClick={() => show(true)}>
          审查请求
        </Button>
        <Dialog
          open={open}
          title="审查索引变更"
          description="生产 · payments-api"
          onClose={() => show(false)}
        >
          计划为回调事件 ID 创建唯一索引。发现重复记录时停止创建，当前仍待审批。
        </Dialog>
      </div>
    </Theme>
  )
}
export const Default: Story = {
  name: '局部作用域',
  args: { children: '项目 · payments-api' },
  render: (args) => <Sample {...args} />,
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: '审查请求' })
    await userEvent.click(trigger)
    await expect(canvas.getByRole('dialog')).toHaveTextContent('当前仍待审批')
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveFocus()
  },
}
export const Pair: Story = {
  name: '同一内容的双主题',
  render: () => (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 320px),1fr))',
        gap: 16,
        width: 'min(100%, 850px)',
      }}
    >
      {(['light', 'dark'] as const).map((mode) => (
        <Sample key={mode} mode={mode}>
          项目 · payments-api
        </Sample>
      ))}
    </div>
  ),
}
