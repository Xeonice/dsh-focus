import type { Meta, StoryObj } from '@storybook/react-vite'
import { Splitter, Card } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 由用户调节两个并列面板的宽度比例。 */
const meta = {
  id: 'focus-splitter',
  title: '布局/Splitter 分隔面板',
  component: Splitter,
  tags: ['autodocs'],
  parameters: guidance('Splitter'),
  args: {
    label: '队列宽度',
    first: <Card title="队列">2 项待审批</Card>,
    second: <Card title="变更摘要">分流 85% → 75%</Card>,
    defaultValue: 40,
  },
} satisfies Meta<typeof Splitter>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const bar = canvas.getByRole('separator')
    bar.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(bar).toHaveAttribute('aria-valuenow', '45')
    await userEvent.keyboard('{Home}')
    await expect(bar).toHaveAttribute('aria-valuenow', '20')
    await userEvent.keyboard('{Enter}')
  },
}
export const Alternative: Story = { name: '均分面板', args: { defaultValue: 50, min: 35, max: 65 } }
