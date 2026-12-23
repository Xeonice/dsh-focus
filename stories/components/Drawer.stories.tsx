import type { Meta, StoryObj } from '@storybook/react-vite'
import { Drawer, Descriptions } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在保留列表上下文的同时查看详情或编辑局部字段。 */
const meta = {
  id: 'focus-drawer',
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
