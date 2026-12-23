import type { Meta, StoryObj } from '@storybook/react-vite'
import { App, Button } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 为同一应用作用域提供消息、通知和轻量确认入口。 */
const meta = {
  id: 'focus-app',
  title: '其他/App 包裹组件',
  component: App,
  tags: ['autodocs'],
  parameters: guidance('App'),
  args: {
    duration: 3000,
    children: ({ message }) => <Button onClick={() => message('草稿已保存')}>保存草稿</Button>,
  },
} satisfies Meta<typeof App>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'))
    await expect(canvas.getByRole('status')).toHaveTextContent('草稿已保存')
  },
}
export const Alternative: Story = {
  name: '操作前确认',
  args: {
    children: ({ confirm, message }) => (
      <Button
        onClick={() =>
          confirm('清除草稿？', '仅清除此浏览器中的草稿。', '清除草稿', () => message('已清除草稿'))
        }
      >
        清除本地草稿
      </Button>
    ),
  },
}
