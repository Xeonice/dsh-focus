import { expect } from 'storybook/test'
import { sampleStack, useReplacementFocus } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Icon, EmptyState } from '../../src/system'
import { guidance } from '../guidance'
import { useState } from 'react'
import { Button, Notice } from '../../src/system'

/** 区分尚无数据、无搜索结果和权限范围为空。 */
const meta = {
  id: 'kijun-emptystate',
  title: '数据展示/EmptyState 空状态',
  component: EmptyState,
  tags: ['autodocs'],
  parameters: guidance('EmptyState'),
  args: {
    title: '当前项目没有任务',
    children: '创建第一项任务后，可在此处跟踪执行状态。',
    icon: <Icon name="Inbox" size={22} />,
  },
  argTypes: { icon: { control: false }, action: { control: false }, children: { control: 'text' } },
} satisfies Meta<typeof EmptyState>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { name: '首次使用' }
export const Filtered: Story = {
  name: '清除筛选',
  args: { title: '没有匹配的任务', children: '试试其他关键词，或清除当前筛选。' },
  render: (args) => {
    const [empty, set] = useState(true)
    const root = useReplacementFocus(empty)
    return (
      <div ref={root}>
        {empty ? (
          <EmptyState {...args} action={<Button onClick={() => set(false)}>清除筛选</Button>} />
        ) : (
          <div style={sampleStack}>
            <Notice title="已恢复全部任务">当前筛选已清除。</Notice>
            <Button onClick={() => set(true)}>恢复筛选</Button>
          </div>
        )}
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '清除筛选' }))
    await expect(canvas.getByRole('button', { name: '恢复筛选' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('button', { name: '清除筛选' })).toHaveFocus()
  },
}
export const Restricted: Story = {
  name: '无权限',
  args: {
    title: '无法查看此项目',
    children: '请联系项目管理员申请查看权限。',
    icon: <Icon name="Lock" size={20} />,
  },
}
export const Missing: Story = {
  name: '对象已失效',
  args: { title: '这个快照已过期', children: '请返回当前运行，选择仍然有效的快照。' },
}
