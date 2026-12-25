import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button, Card, Descriptions, EvidenceBlock, Flex } from '../../src/system'
import { expect } from 'storybook/test'
import { useState } from 'react'
import { guidance } from '../guidance'

/** 在一个方向上分配控件和信息的剩余空间。 */
const meta = {
  id: 'kijun-flex',
  title: '布局/Flex 弹性布局',
  component: Flex,
  tags: ['autodocs'],
  parameters: guidance('Flex'),
  args: {
    gap: 12,
    justify: 'space-between',
    children: '待审批',
  },
  render: (args) => {
    const [open, show] = useState(false)
    return (
      <div style={{ width: '100%' }}>
        <Flex {...args}>
          <strong>{args.children}</strong>
          <Button size="sm" aria-expanded={open} onClick={() => show(!open)}>
            {open ? '收起详情' : '查看详情'}
          </Button>
        </Flex>
        {open && <p>payments-api · 为支付回调增加唯一索引，等待管理员审核。</p>}
      </div>
    )
  },
} satisfies Meta<typeof Flex>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: '查看详情' }))
    await expect(canvas.getByText(/payments-api/)).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: '收起详情' }))
  },
}
export const Alternative: Story = {
  name: '垂直排列',
  args: { vertical: true, align: 'start', justify: 'start' },
}
export const Cards: Story = {
  name: '等宽卡片纵排',
  args: { vertical: true, align: 'stretch', gap: 16 },
  render: (args) => (
    <div style={{ width: '100%' }}>
      <Flex vertical={args.vertical} align={args.align} gap={args.gap}>
        <Card title="当前配置">
          <Descriptions
            label="payments-api 当前配置"
            columns={3}
            items={[
              { label: '项目', value: 'payments-api' },
              { label: '变更编号', value: 'CHG-204' },
              { label: '发布名称', value: '支付回调索引' },
              { label: '权重', value: '20' },
              { label: '自动回退', value: '否（false）' },
            ]}
          />
        </Card>
        <EvidenceBlock title="校验结果" text={'前置校验完成。\n32 项检查全部通过。'} />
      </Flex>
    </div>
  ),
  play: async ({ canvas }) => {
    // 纵排允许换行时，浏览器按收缩后的宽度确定高度，拉满宽度后卡片底部会留白。
    const stack = canvas.getByText('当前配置').closest<HTMLElement>('.ah-flex')!
    const heights = () => [...stack.children].map((el) => Math.round(el.getBoundingClientRect().height))
    const stacked = heights()
    stack.style.display = 'block'
    const natural = heights()
    stack.style.display = 'flex'
    await expect(stacked).toEqual(natural)
  },
}
export const SelectedLabel: Story = {
  name: '选中按钮的行内标签',
  args: { as: 'span', gap: 8, children: '生产环境' },
  render: (args) => {
    const [selected, setSelected] = useState(true)
    return (
      <Button
        variant={selected ? 'primary' : 'secondary'}
        aria-pressed={selected}
        onClick={() => setSelected(!selected)}
      >
        <Flex {...args} as="span">
          <span>{args.children}</span>
          <span>12</span>
        </Flex>
      </Button>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const button = canvas.getByRole('button', { name: /生产环境/ })
    const label = canvas.getByText('生产环境')
    for (const pressed of [true, false]) {
      await expect(button).toHaveAttribute('aria-pressed', String(pressed))
      await expect(label.parentElement?.tagName).toBe('SPAN')
      await expect(getComputedStyle(label).color).toBe(getComputedStyle(button).color)
      await userEvent.click(button)
    }
  },
}
