import type { Meta, StoryObj } from '@storybook/react-vite'
import { Rate } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 记录一次对回答或产物的主观评价。 */
const meta = {
  id: 'focus-rate',
  title: '数据录入/Rate 评分',
  component: Rate,
  tags: ['autodocs'],
  parameters: guidance('Rate'),
  args: { label: '本次回答的帮助程度', defaultValue: 4, count: 5 },
  argTypes: { count: { control: { type: 'range', min: 2, max: 10, step: 1 } } },
} satisfies Meta<typeof Rate>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const item = canvas.getByRole('radio', { name: '3 分' })
    await userEvent.click(item)
    await expect(item).toBeChecked()
    await userEvent.keyboard('{ArrowRight}')
  },
}
export const Alternative: Story = { name: '尚未评分', args: { defaultValue: 0 } }
