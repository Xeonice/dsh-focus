import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tour, Space } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 按步骤介绍现有界面中的入口，并高亮相应目标。 */
const meta = {
  id: 'focus-tour',
  title: '数据展示/Tour 漫游式引导',
  component: Tour,
  tags: ['autodocs'],
  parameters: guidance('Tour'),
  args: {
    label: '了解运行详情',
    steps: [
      { title: '定位任务', description: '从这里确认任务属于哪个项目。', target: 'task' },
      { title: '核对状态', description: '查看当前是否等待审批。', target: 'state' },
    ],
    children: (
      <Space>
        <strong data-tour="task">payments-api</strong>
        <span data-tour="state">待审批</span>
      </Space>
    ),
  },
} satisfies Meta<typeof Tour>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button')
    await userEvent.click(trigger)
    await expect(canvas.getByText('payments-api')).toHaveAttribute('data-guided', 'true')
    await userEvent.click(canvas.getByText('下一步'))
    await expect(canvas.getByText('待审批')).toHaveAttribute('data-guided', 'true')
    await userEvent.click(canvas.getByText('完成'))
    await expect(trigger).toHaveFocus()
  },
}
export const Alternative: Story = {
  name: '单步说明',
  args: { steps: [{ title: '运行状态', description: '等待审批时不会执行写入。', target: 'state' }] },
}
