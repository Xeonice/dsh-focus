import type { Meta, StoryObj } from '@storybook/react-vite'
import { TreeSelect } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在有限空间中从树状资源中选择一项。 */
const meta = {
  id: 'kijun-treeselect',
  title: '数据录入/TreeSelect 树选择',
  component: TreeSelect,
  tags: ['autodocs'],
  parameters: guidance('TreeSelect'),
  args: {
    label: '默认项目',
    items: [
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
    defaultValue: 'payments',
  },
} satisfies Meta<typeof TreeSelect>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button')
    await userEvent.click(button)
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await expect(button).toHaveTextContent('认证服务')
    await expect(button).toHaveFocus()
  },
}
export const Alternative: Story = { name: '未选择项目', args: { defaultValue: '' } }
