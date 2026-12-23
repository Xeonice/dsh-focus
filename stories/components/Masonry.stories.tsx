import type { Meta, StoryObj } from '@storybook/react-vite'
import { Masonry, Card } from '../../src/system'
import { guidance } from '../guidance'

/** 把高度不一的预览按列自然排布。 */
const meta = {
  id: 'focus-masonry',
  title: '布局/Masonry 瀑布流',
  component: Masonry,
  tags: ['autodocs'],
  parameters: guidance('Masonry'),
  args: {
    columns: 2,
    gap: 12,
    items: [
      <Card key="a" title="评测报告">
        126 条用例中有 2 条需人工核验。
      </Card>,
      <Card key="b" title="补丁">
        +18 −4
      </Card>,
      <Card key="c" title="沙箱日志">
        128 KB
      </Card>,
      <Card key="d" title="预览">
        可访问至 18:00
      </Card>,
    ],
  },
} satisfies Meta<typeof Masonry>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = { name: '基本用法' }
export const Alternative: Story = { name: '顺序阅读', args: { columns: 1 } }
