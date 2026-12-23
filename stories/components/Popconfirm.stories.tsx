import { useReplacementFocus } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button, Popconfirm } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'
import { useState } from 'react'
/** 在可撤回操作旁就近核对一次简单选择。 */
const meta = {
  id: 'kijun-popconfirm',
  title: '反馈/Popconfirm 气泡确认框',
  component: Popconfirm,
  tags: ['autodocs'],
  parameters: guidance('Popconfirm'),
  args: { label: '清空筛选', question: '清空当前项目的 3 个筛选条件？', confirmLabel: '清空条件' },
  render: (args) => {
    const [done, set] = useState(false)
    const root = useReplacementFocus(done)
    return (
      <div ref={root}>
        {done ? (
          <Button onClick={() => set(false)}>恢复筛选</Button>
        ) : (
          <Popconfirm {...args} onConfirm={() => set(true)} />
        )}
        <div role="status">{done ? '已清空当前筛选' : ''}</div>
      </div>
    )
  },
} satisfies Meta<typeof Popconfirm>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button')
    await userEvent.click(trigger)
    await expect(canvas.getByRole('button', { name: '取消' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveFocus()
    await userEvent.click(trigger)
    await userEvent.click(canvas.getByRole('button', { name: '清空条件' }))
    await expect(canvas.getByRole('status')).toHaveTextContent('已清空')
    await userEvent.click(canvas.getByRole('button', { name: '恢复筛选' }))
    await expect(canvas.getByRole('button', { name: '清空筛选' })).toHaveFocus()
  },
}
export const Alternative: Story = { name: '不能操作', args: { disabled: true } }
