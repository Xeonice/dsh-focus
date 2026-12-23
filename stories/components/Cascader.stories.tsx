import type { Meta, StoryObj } from '@storybook/react-vite'
import { Cascader } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 逐层限定组织、项目和资源的选择范围。 */
const meta = {
  id: 'focus-cascader',
  title: '数据录入/Cascader 级联选择',
  component: Cascader,
  tags: ['autodocs'],
  parameters: guidance('Cascader'),
  args: {
    label: '资源范围',
    options: [
      {
        label: '研发',
        value: 'dev',
        children: [
          { value: 'payments', label: '支付服务' },
          { value: 'auth', label: '认证服务' },
        ],
      },
      { label: '运营', value: 'ops', children: [{ label: '管理后台', value: 'admin' }] },
    ],
    defaultValue: ['dev', 'payments'],
  },
} satisfies Meta<typeof Cascader>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const top = canvas.getAllByRole('combobox')[0]
    await userEvent.selectOptions(top, 'ops')
    await expect(canvas.getAllByRole('combobox')[1]).toHaveValue('')
    await expect(canvas.getByRole('option', { name: '管理后台' })).toBeVisible()
  },
}
export const Alternative: Story = { name: '从第一级开始', args: { defaultValue: [] } }
