import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import { useState } from 'react'
import { Affix, Button, Checkbox, Space } from '../../src/system'
import { guidance } from '../guidance'

/** 在滚动区域内保留持续需要的操作或上下文。 */
const meta = {
  id: 'focus-affix',
  title: '其他/Affix 固钉',
  component: Affix,
  tags: ['autodocs'],
  parameters: guidance('Affix'),
  args: { children: <strong>项目 · payments-api</strong>, offset: 0, edge: 'top' },
  argTypes: { edge: { control: false } },
  render: (args) => {
    const [selected, set] = useState<string[]>([])
    const [result, report] = useState('')
    return (
      <div
        role="region"
        aria-label="配置列表"
        tabIndex={0}
        style={{ height: 144, overflow: 'auto', scrollPaddingBlock: 44 }}
      >
        {args.edge === 'top' && <Affix {...args} />}
        <Space vertical>
          {[
            '运行结束通知',
            '失败重试',
            '输出归档',
            '保留检查点',
            '保留构建日志',
            '生成用量报告',
            '生成变更摘要',
          ].map((label) => (
            <Checkbox
              key={label}
              label={label}
              checked={selected.includes(label)}
              onChange={(event) => {
                set(event.target.checked ? [...selected, label] : selected.filter((s) => s !== label))
                report('')
              }}
            />
          ))}
        </Space>
        {args.edge === 'bottom' && (
          <Affix {...args}>
            <Space>
              <Button size="sm" onClick={() => report('已保存 ' + selected.length + ' 项设置')}>
                {args.children}
              </Button>
              <span role="status">{result}</span>
            </Space>
          </Affix>
        )}
      </div>
    )
  },
} satisfies Meta<typeof Affix>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = { name: '基本用法' }
export const Alternative: Story = {
  name: '底部保留操作',
  args: { edge: 'bottom', children: '保存草稿' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('checkbox', { name: '生成变更摘要' }))
    await userEvent.click(canvas.getByRole('button', { name: '保存草稿' }))
    await expect(canvas.getByRole('status')).toHaveTextContent('已保存 1 项设置')
  },
}
