import type { Meta, StoryObj } from '@storybook/react-vite'
import { Slider } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fireEvent } from 'storybook/test'

/** 在明确区间内调节近似数值并实时展示结果。 */
const meta = {
  id: 'kijun-slider',
  title: '数据录入/Slider 滑动输入条',
  component: Slider,
  tags: ['autodocs'],
  parameters: guidance('Slider'),
  args: { label: '候选模型流量', defaultValue: 15, min: 0, max: 100, step: 5, suffix: '%' },
} satisfies Meta<typeof Slider>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    const bar = canvas.getByRole('slider')
    await fireEvent.change(bar, { target: { value: '20' } })
    await expect(bar).toHaveAttribute('aria-valuetext', '20%')
    await fireEvent.change(bar, { target: { value: '15' } })
  },
}
export const Alternative: Story = { name: '锁定分流', args: { disabled: true, defaultValue: 0 } }
