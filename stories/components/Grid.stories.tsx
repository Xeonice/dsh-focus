import type { Meta, StoryObj } from '@storybook/react-vite'
import { Grid, Statistic } from '../../src/system'
import { guidance } from '../guidance'

/** 把同类信息排列为随容器变化的等宽列。 */
const meta = {
  id: 'kijun-grid',
  title: '布局/Grid 栅格',
  component: Grid,
  tags: ['autodocs'],
  parameters: guidance('Grid'),
  args: {
    columns: 3,
    gap: 12,
    children: (
      <>
        <Statistic label="项目" value={12} />
        <Statistic label="任务" value={36} />
        <Statistic label="待审批" value={2} />
      </>
    ),
  },
} satisfies Meta<typeof Grid>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = { name: '基本用法' }
export const Alternative: Story = { name: '两列窄容器', args: { columns: 2, minWidth: 144, gap: 16 } }
