import type { Meta, StoryObj } from '@storybook/react-vite'
import { Descriptions } from '../../src/system'
import { guidance } from '../guidance'

/** 以键值对展示单个对象的属性。 */
const meta = {
  id: 'kijun-descriptions',
  title: '数据展示/Descriptions 描述列表',
  component: Descriptions,
  tags: ['autodocs'],
  parameters: guidance('Descriptions'),
  args: {
    label: '运行属性',
    columns: 2,
    items: [
      { label: '项目', value: 'payments-api' },
      { label: '环境', value: '生产' },
      { label: '负责人', value: '周知遥' },
      { label: '策略', value: '写入前审批' },
    ],
  },
} satisfies Meta<typeof Descriptions>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = { name: '基本用法' }
export const Alternative: Story = { name: '单列详情', args: { columns: 1 } }
