import type { Meta, StoryObj } from '@storybook/react-vite'
import { FloatButton, Icon } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在长页面提供跨区可用的快捷动作。 */
const meta = {
  id: 'kijun-floatbutton',
  title: '通用/FloatButton 悬浮按钮',
  component: FloatButton,
  tags: ['autodocs'],
  parameters: guidance('FloatButton'),
  args: { label: '回到顶部', fixed: false, disabled: false },
} satisfies Meta<typeof FloatButton>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: '回到顶部' })).toBeEnabled()
  },
}
export const Alternative: Story = {
  name: '暂不可用',
  args: { label: '暂无新日志', disabled: true, icon: <Icon name="FileText" /> },
}
