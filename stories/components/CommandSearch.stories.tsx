import type { Meta, StoryObj } from '@storybook/react-vite'
import { CommandSearch } from '../../src/system'
import { guidance } from '../guidance'
import { expect, fn } from 'storybook/test'
import { useState, useLayoutEffect } from 'react'

/** 在当前身份可见的页面、命令或记录中搜索并跳转。 */
const meta = {
  id: 'kijun-commandsearch',
  title: 'Kijun 专用/CommandSearch 命令搜索',
  component: CommandSearch,
  tags: ['autodocs'],
  parameters: guidance('CommandSearch'),
  args: {
    label: '搜索记录',
    placeholder: '输入任务或路由名',
    value: '',
    items: [
      { id: 'run_284', label: '修复支付回调', detail: '任务 · payments-api' },
      { id: 'route_02', label: '支付路由', detail: '路由 · payments-primary' },
    ],
    onChange: fn(),
    onSelect: fn(),
  },
  render: (args) => {
    const [query, search] = useState(args.value)
    const [selection, select] = useState('')
    useLayoutEffect(() => search(args.value), [args.value])
    return (
      <div style={{ width: 400, maxWidth: '100%' }}>
        <CommandSearch
          {...args}
          value={query}
          onChange={(value) => {
            search(value)
            select('')
            args.onChange(value)
          }}
          items={args.items.filter((item) => (item.label + ' ' + item.detail).includes(query.trim()))}
          onSelect={(id) => {
            select(id)
            args.onSelect(id)
          }}
        />
        <div aria-live="polite">{selection && '已选择 ' + selection}</div>
      </div>
    )
  },
} satisfies Meta<typeof CommandSearch>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '键盘浏览与选中',
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole('combobox')
    await userEvent.click(input)
    await userEvent.keyboard('{ArrowUp}{Enter}')
    await expect(input).toHaveFocus()
    await expect(args.onSelect).toHaveBeenCalledWith('route_02')
    await userEvent.type(input, '任务')
    await expect(canvas.getAllByRole('option')).toHaveLength(1)
    await userEvent.keyboard('{Enter}')
    await expect(args.onSelect).toHaveBeenCalledWith('run_284')
  },
}
export const NoMatch: Story = {
  name: '无结果时清除查询',
  args: { value: 'docs', selectFirst: true },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('combobox')
    await expect(input).toHaveAttribute('aria-expanded', 'false')
    await expect(canvas.getByText('没有匹配结果')).toBeVisible()
    await userEvent.clear(input)
    await expect(canvas.getAllByRole('option')).toHaveLength(2)
    await expect(canvas.getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true')
  },
}
