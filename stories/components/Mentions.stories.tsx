import type { Meta, StoryObj } from '@storybook/react-vite'
import { Mentions } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在一段指令的插入点引用项目成员或智能体。 */
const meta = {
  id: 'focus-mentions',
  title: '数据录入/Mentions 提及',
  component: Mentions,
  tags: ['autodocs'],
  parameters: guidance('Mentions'),
  args: {
    label: '协作指令',
    options: [
      { label: '代码审查', value: 'reviewer' },
      { label: '测试助手', value: 'tester' },
    ],
    placeholder: '输入 @ 选择智能体',
  },
} satisfies Meta<typeof Mentions>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const box = canvas.getByRole('combobox')
    await userEvent.type(box, '@test')
    await userEvent.keyboard('{Enter}')
    await expect(box).toHaveValue('@tester ')
    await userEvent.clear(box)
    await userEvent.type(box, '请 @')
    await userEvent.keyboard('{Home}{ArrowDown}')
    await expect(canvas.queryByRole('listbox')).toBeNull()
    await userEvent.clear(box)
    await userEvent.type(box, '请 @ 核对补丁')
    await userEvent.keyboard('{Home}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowDown}{Enter}')
    await expect(box).toHaveValue('请 @reviewer 核对补丁')
    await expect(box).toHaveProperty('selectionStart', '请 @reviewer '.length)
    await userEvent.keyboard('{Home}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowDown}{ArrowDown}{Enter}')
    await expect(box).toHaveValue('请 @tester 核对补丁')
    await expect(box).toHaveProperty('selectionStart', '请 @tester '.length)
    await userEvent.clear(box)
  },
}
export const Alternative: Story = { name: '带现有提及', args: { defaultValue: '请 @reviewer 核对补丁' } }
