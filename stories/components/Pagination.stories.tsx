import type { Meta, StoryObj } from '@storybook/react-vite'
import { Pagination } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 按相同大小分批浏览记录，明确当前位置。 */
const meta = {
  id: 'focus-pagination',
  title: '导航/Pagination 分页',
  component: Pagination,
  tags: ['autodocs'],
  parameters: guidance('Pagination'),
  args: { total: 126, pageSize: 10, defaultPage: 1 },
} satisfies Meta<typeof Pagination>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '下一页' }))
    await expect(canvas.getByRole('button', { name: '第 2 页' })).toHaveAttribute('aria-current', 'page')
    await userEvent.click(canvas.getByRole('button', { name: '上一页' }))
    await expect(canvas.getByRole('button', { name: '第 1 页' })).toHaveFocus()
  },
}
export const Alternative: Story = { name: '末页边界', args: { defaultPage: 13 } }
