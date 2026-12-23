import { sampleStack } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from '../../src/system'
import { guidance } from '../guidance'
import { useState } from 'react'
import { Button, Notice } from '../../src/system'

/** 在首次读取期间，按即将出现的内容形状预留空间。 */
const meta = {
  id: 'kijun-skeleton',
  title: '反馈/Skeleton 加载占位',
  component: Skeleton,
  tags: ['autodocs'],
  parameters: guidance('Skeleton'),
  args: { label: '正在加载路由', rows: 4 },
  argTypes: { rows: { control: { type: 'range', min: 1, max: 12, step: 1 } } },
  decorators: [
    (Story) => (
      <div style={sampleStack}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Skeleton>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { name: '占位' }
export const Loaded: Story = {
  name: '加载与替换',
  render: (args) => {
    const [busy, set] = useState(true)
    return (
      <div style={sampleStack}>
        <div aria-busy={busy}>
          {busy ? <Skeleton {...args} /> : <Notice title="已载入 6 条路由">1 条路由需要关注。</Notice>}
        </div>
        <Button onClick={() => set(!busy)}>{busy ? '显示内容' : '重新加载'}</Button>
      </div>
    )
  },
}
