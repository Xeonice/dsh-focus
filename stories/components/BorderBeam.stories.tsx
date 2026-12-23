import type { Meta, StoryObj } from '@storybook/react-vite'
import { BorderBeam, Card } from '../../src/system'
import { guidance } from '../guidance'

/** 以一次短暂的中性描边提示刚出现的内容。 */
const meta = {
  id: 'kijun-borderbeam',
  title: '其他/BorderBeam 边框流光',
  component: BorderBeam,
  tags: ['autodocs'],
  parameters: guidance('BorderBeam'),
  args: { children: <Card title="新产物已就绪">变更报告可查看</Card>, active: true },
} satisfies Meta<typeof BorderBeam>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = { name: '基本用法' }
export const Alternative: Story = { name: '静态轮廓', args: { active: false } }
