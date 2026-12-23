import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tree } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 浏览和选择有明确父子关系的资源。 */
const meta = {
  id: 'kijun-tree',
  title: '数据展示/Tree 树形控件',
  component: Tree,
  tags: ['autodocs'],
  parameters: guidance('Tree'),
  args: {
    label: '项目树',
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
} satisfies Meta<typeof Tree>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const leaf = canvas.getByRole('treeitem', { name: '支付服务' })
    leaf.focus()
    await userEvent.keyboard('{ArrowDown}{Enter}')
    await expect(canvas.getByRole('treeitem', { name: '认证服务' })).toHaveAttribute('aria-selected', 'true')
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    await expect(canvas.getByRole('treeitem', { name: '研发' })).toHaveAttribute('aria-expanded', 'false')
  },
}
export const Alternative: Story = { name: '全部收起', args: { defaultValue: '' } }
