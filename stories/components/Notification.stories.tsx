import { useReplacementFocus } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button, Notification } from '../../src/system'
import { guidance } from '../guidance'
import { useState } from 'react'
import { expect } from 'storybook/test'

/** 让跨页面事件保留可回看的说明和后续操作。 */
const meta = {
  id: 'focus-notification',
  title: '反馈/Notification 通知提醒框',
  component: Notification,
  tags: ['autodocs'],
  parameters: guidance('Notification'),
  args: {
    title: '评测已完成',
    children: '运行 run_7a94c112 的报告已保存，可在产物中查看。',
    tone: 'success',
  },
  render: (args) => {
    const [closed, setClosed] = useState(false)
    const root = useReplacementFocus(closed)
    return (
      <div ref={root}>
        {closed ? (
          <Button onClick={() => setClosed(false)}>重新显示通知</Button>
        ) : (
          <Notification {...args} onClose={() => setClosed(true)} />
        )}
      </div>
    )
  },
} satisfies Meta<typeof Notification>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '关闭通知' }))
    await expect(canvas.queryByText('评测已完成')).toBeNull()
    const again = canvas.getByRole('button', { name: '重新显示通知' })
    await expect(again).toHaveFocus()
    await userEvent.click(again)
    await expect(canvas.getByText('评测已完成')).toBeVisible()
    await expect(canvas.getByRole('button', { name: '关闭通知' })).toHaveFocus()
  },
}
export const Alternative: Story = {
  name: '需要复核',
  args: { title: '有 2 项检查未通过', tone: 'warning', children: '发布已暂停，请检查失败用例。' },
}
