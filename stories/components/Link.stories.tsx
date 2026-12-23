import type { Meta, StoryObj } from '@storybook/react-vite'
import { Link } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'
import { useState } from 'react'

/** 打开另一个页面、文档或可分享的业务对象。 */
const meta = {
  id: 'kijun-link',
  title: 'Kijun 专用/Link 链接',
  component: Link,
  tags: ['autodocs'],
  parameters: guidance('Link'),
  args: { href: '#run-284', children: '查看执行详情' },
  render: (args) => {
    const [opened, show] = useState('')
    return (
      <div>
        <Link
          {...args}
          onClick={(event) => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
            event.preventDefault()
            show(args.href)
          }}
        />
        <div role="status">{opened && '示例目标 ' + opened}</div>
      </div>
    )
  },
} satisfies Meta<typeof Link>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '正文链接',
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole('link', { name: '查看执行详情' })
    await expect(link).toHaveAttribute('href', '#run-284')
    link.focus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('status')).toHaveTextContent('示例目标 #run-284')
  },
}
export const Primary: Story = {
  name: '作为下一步入口',
  args: { variant: 'primary', href: '#review-312', children: '审查请求' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('link', { name: '审查请求' }))
    await expect(canvas.queryByRole('button')).toBeNull()
    await expect(canvas.getByRole('status')).toHaveTextContent('#review-312')
  },
}
