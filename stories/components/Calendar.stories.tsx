import type { Meta, StoryObj } from '@storybook/react-vite'
import { Calendar } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 按月浏览有计划或事件的日期，选择一个自然日。 */
const meta = {
  id: 'focus-calendar',
  title: '数据展示/Calendar 日历',
  component: Calendar,
  tags: ['autodocs'],
  parameters: guidance('Calendar'),
  args: { label: '发布日历', defaultValue: '2026-12-23', marked: ['2026-12-10', '2026-12-17', '2026-12-24'] },
} satisfies Meta<typeof Calendar>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const date = canvas.getByRole('button', { name: '2026 年 12 月 23 日' })
    await expect(date.getBoundingClientRect().width).toBeGreaterThanOrEqual(24)
    date.focus()
    await userEvent.keyboard('{ArrowRight}{Enter}')
    await expect(canvas.getByRole('button', { name: /12 月 24 日/ })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(canvas.getByRole('button', { name: '下个月' }))
    await expect(canvas.getByText('2027 年 1 月')).toBeVisible()
  },
}
export const Alternative: Story = { name: '跨年查看', args: { defaultValue: '2027-01-01', marked: [] } }
