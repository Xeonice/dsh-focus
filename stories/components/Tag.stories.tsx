import { useReplacementFocus } from '../fixtures'
import { expect } from 'storybook/test'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tag, Button } from '../../src/system'
import { guidance } from '../guidance'
import { useState } from 'react'
/** 用低权重短标签表达分类或可移除的筛选条件。 */
const meta = {
  id: 'focus-tag',
  title: '数据展示/Tag 标签',
  component: Tag,
  tags: ['autodocs'],
  parameters: guidance('Tag'),
  args: { children: '生产环境', outlined: false },
} satisfies Meta<typeof Tag>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = { name: '基本用法' }
export const Alternative: Story = {
  name: '可移除筛选',
  args: { outlined: true, removeLabel: '移除生产环境' },
  render: (args) => {
    const [active, change] = useState(true)
    const root = useReplacementFocus(active)
    return (
      <div ref={root}>
        {active ? (
          <Tag {...args} onRemove={() => change(false)} />
        ) : (
          <Button onClick={() => change(true)}>恢复筛选</Button>
        )}
      </div>
    )
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '移除生产环境' }))
    await expect(canvas.getByRole('button', { name: '恢复筛选' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('button', { name: '移除生产环境' })).toHaveFocus()
  },
}
