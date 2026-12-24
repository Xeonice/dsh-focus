import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button, Drawer, Descriptions, Menu } from '../../src/system'
import { guidance } from '../guidance'
import { expect, within } from 'storybook/test'
import { useState } from 'react'

/** 在保留列表上下文的同时查看详情或编辑局部字段。 */
const meta = {
  id: 'kijun-drawer',
  title: '反馈/Drawer 抽屉',
  component: Drawer,
  tags: ['autodocs'],
  parameters: guidance('Drawer'),
  argTypes: { busy: { control: false } },
  args: {
    dismissOnBackdrop: true,
    label: '查看任务详情',
    title: '修复缓存失效',
    description: 'payments-api · 预发布',
    children: (
      <Descriptions
        items={[
          { label: '负责人', value: '许言' },
          { label: '运行次数', value: 3 },
        ]}
      />
    ),
  },
} satisfies Meta<typeof Drawer>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button')
    await userEvent.click(trigger)
    await expect(canvas.getByRole('dialog')).toHaveAttribute('data-placement', 'end')
    const dialog = canvas.getByRole('dialog')
    await expect(
      Math.abs(dialog.getBoundingClientRect().right - dialog.ownerDocument.documentElement.clientWidth),
    ).toBeLessThan(1)
    await userEvent.pointer({ keys: '[MouseLeft]', target: dialog, coords: { clientX: 2, clientY: 2 } })
    if (args.dismissOnBackdrop === false) {
      await expect(dialog).toBeVisible()
      await userEvent.keyboard('{Escape}')
    }
    await expect(canvas.queryByRole('dialog')).toBeNull()
    await expect(trigger).toHaveFocus()
  },
}
export const Alternative: Story = {
  name: '起点侧栏',
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button')
    await userEvent.click(trigger)
    const dialog = canvas.getByRole('dialog')
    await expect(dialog.getBoundingClientRect().left).toBe(0)
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveFocus()
  },
  args: {
    placement: 'start',
    label: '打开任务目录',
    title: '任务目录',
    description: '当前项目',
    children: '任务与审批',
  },
}

export const Navigation: Story = {
  name: '窄屏主导航',
  args: { variant: 'navigation', label: '打开导航', title: '项目导航', description: '管理后台' },
  render: (args) => {
    const [current, select] = useState('#reviews')
    const [open, setOpen] = useState(false)
    return (
      <>
        <Button aria-haspopup="dialog" onClick={() => setOpen(true)}>
          {args.label}
        </Button>
        <Drawer
          variant={args.variant}
          title={args.title}
          description={args.description}
          dismissOnBackdrop={args.dismissOnBackdrop}
          onChange={setOpen}
          open={open}
        >
          <Menu
            label="管理后台"
            items={[
              { href: '#overview', label: '概览', current: current === '#overview' },
              { href: '#reviews', label: '审批', suffix: <span>2</span>, current: current === '#reviews' },
            ]}
            onNavigate={(href, event) => {
              event.preventDefault()
              select(href)
              setOpen(false)
            }}
          />
        </Drawer>
      </>
    )
  },
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: '打开导航' })
    await userEvent.click(trigger)
    const panel = canvas.getByRole('dialog', { name: '项目导航' })
    const width = panel.ownerDocument.documentElement.clientWidth
    await expect(panel.getBoundingClientRect().width).toBeCloseTo(Math.min(236, width - 32), 0)
    await expect(panel.getBoundingClientRect().left).toBe(0)
    await expect(getComputedStyle(panel).backgroundColor).toMatch(/^rgb\(/)
    await expect(panel.contains(panel.ownerDocument.activeElement)).toBe(true)
    await expect(within(panel).getByRole('link', { name: /审批\s*2/ })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await userEvent.click(within(panel).getByRole('link', { name: '概览' }))
    await expect(trigger).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('link', { name: '概览' })).toHaveAttribute('aria-current', 'page')
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveFocus()
  },
}
