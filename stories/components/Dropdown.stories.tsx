import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { sampleStack } from '../fixtures'
import { Dropdown, Message, Field } from '../../src/system'
import { guidance } from '../guidance'
import { expect, waitFor } from 'storybook/test'

/** 收纳一组低频且上下文明确的操作。 */
const meta = {
  id: 'kijun-dropdown',
  title: '导航/Dropdown 下拉菜单',
  component: Dropdown,
  tags: ['autodocs'],
  parameters: guidance('Dropdown'),
  args: {
    label: '更多操作',
    items: [
      { value: 'copy', label: '复制链接' },
      { value: 'retry', label: '重试', disabled: true },
      { value: 'download', label: '下载日志' },
    ],
  },
  render: (args) => {
    const [result, report] = useState('')
    const [manual, setManual] = useState('')
    async function select(key: string) {
      setManual('')
      if (key === 'copy') {
        const address = window.location.href
        try {
          await navigator.clipboard.writeText(address)
          report('已复制当前示例链接。')
        } catch {
          setManual(address)
          report('无法访问剪贴板，请手动复制。')
        }
      } else if (key === 'download') {
        const file = new Blob(['14:32:06 web-console · 构建成功，18 项测试通过。\n'], {
          type: 'text/plain;charset=utf-8',
        })
        const link = document.createElement('a')
        link.href = URL.createObjectURL(file)
        link.download = 'web-console-build.log'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
        report('已请求下载 web-console-build.log。')
      }
    }
    return (
      <div style={sampleStack}>
        <Dropdown {...args} onSelect={select} />
        {result && <Message>{result}</Message>}
        {manual && <Field label="当前示例链接" readOnly value={manual} onFocus={(e) => e.target.select()} />}
      </div>
    )
  },
} satisfies Meta<typeof Dropdown>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button')
    await userEvent.click(trigger)
    await expect(canvas.getByRole('menuitem', { name: '复制链接' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('menuitem', { name: '下载日志' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveFocus()
    await expect(canvas.queryByRole('menu')).toBeNull()
  },
}
export const Alternative: Story = { name: '无可用操作', args: { disabled: true } }

export const LongMenu: Story = {
  name: '长菜单内定位',
  args: {
    fixed: true,
    value: '31',
    items: Array.from({ length: 32 }, (_, i) => ({ value: String(i), label: '项目 ' + i })),
  },
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button')
    await expect(trigger).toHaveAccessibleName('项目 31，更多操作')
    const start = trigger.getBoundingClientRect().top
    await userEvent.click(trigger)
    const last = canvas.getByRole('menuitemradio', { name: '项目 31' })
    const menu = canvas.getByRole('menu')
    await waitFor(() => {
      expect(last).toHaveFocus()
      expect(menu.scrollTop).toBeGreaterThan(0)
      expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(menu.getBoundingClientRect().bottom + 1)
    })
    await userEvent.keyboard('{Home}')
    await expect(canvas.getByRole('menuitemradio', { name: '项目 0' })).toHaveFocus()
    await expect(menu.scrollTop).toBeLessThanOrEqual(6)
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveFocus()
    await expect(Math.abs(trigger.getBoundingClientRect().top - start)).toBeLessThan(1)
  },
}
