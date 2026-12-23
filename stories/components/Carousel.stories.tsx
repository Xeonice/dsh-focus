import type { Meta, StoryObj } from '@storybook/react-vite'
import { Carousel, Card } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在同一位置逐个查看一组相关预览。 */
const meta = {
  id: 'kijun-carousel',
  title: '数据展示/Carousel 走马灯',
  component: Carousel,
  tags: ['autodocs'],
  parameters: guidance('Carousel'),
  args: {
    label: '运行产物',
    items: [
      <Card key="a" title="变更补丁">
        涉及 2 个文件
      </Card>,
      <Card key="b" title="测试报告">
        186 项通过
      </Card>,
    ],
  },
} satisfies Meta<typeof Carousel>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '下一项' }))
    await expect(canvas.getByText('186 项通过')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: '上一项' }))
  },
}
export const Alternative: Story = {
  name: '单项展示',
  args: {
    items: [
      <Card key="c" title="发布说明">
        已准备就绪
      </Card>,
    ],
  },
}
