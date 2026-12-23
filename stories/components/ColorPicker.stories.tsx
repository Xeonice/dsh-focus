import type { Meta, StoryObj } from '@storybook/react-vite'
import { ColorPicker } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 为用户自定义的标注选择六位十六进制色值。 */
const meta = {
  id: 'focus-colorpicker',
  title: '数据录入/ColorPicker 颜色选择器',
  component: ColorPicker,
  tags: ['autodocs'],
  parameters: guidance('ColorPicker'),
  args: { label: '标注色', defaultValue: '#737373' },
} satisfies Meta<typeof ColorPicker>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByText('#737373')).toBeVisible()
  },
}
export const Alternative: Story = { name: '只读标注', args: { defaultValue: '#262626', disabled: true } }
