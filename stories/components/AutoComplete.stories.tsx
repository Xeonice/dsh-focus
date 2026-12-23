import type { Meta, StoryObj } from '@storybook/react-vite'
import { AutoComplete } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在允许自由输入的同时提供匹配的候选值。 */
const meta = {
  id: 'kijun-autocomplete',
  title: '数据录入/AutoComplete 自动完成',
  component: AutoComplete,
  tags: ['autodocs'],
  parameters: guidance('AutoComplete'),
  args: {
    label: '工作分支',
    options: [
      { value: 'main', label: 'main' },
      { value: 'fix/login', label: 'fix/login' },
      { value: 'fix/cache', label: 'fix/cache' },
    ],
    placeholder: '输入分支名称',
  },
} satisfies Meta<typeof AutoComplete>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const box = canvas.getByRole('combobox')
    await userEvent.type(box, 'fix')
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await expect(box).toHaveValue('fix/cache')
    await userEvent.clear(box)
    await userEvent.keyboard('{Escape}')
  },
}
export const Alternative: Story = { name: '预填分支', args: { defaultValue: 'feature/auth' } }
