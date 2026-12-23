import type { Meta, StoryObj } from '@storybook/react-vite'
import { Collapse } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 按需展开日志、补充条件或目录组。 */
const meta = {
  id: 'focus-collapse',
  title: '数据展示/Collapse 折叠面板',
  component: Collapse,
  tags: ['autodocs'],
  parameters: guidance('Collapse'),
  args: {
    title: '构建日志 · 3 个步骤',
    children: '安装依赖、执行检查、生成预览均已完成。',
    defaultOpen: false,
  },
} satisfies Meta<typeof Collapse>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole('button')
    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await userEvent.keyboard(' ')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  },
}
export const Alternative: Story = { name: '默认展开', args: { defaultOpen: true } }
