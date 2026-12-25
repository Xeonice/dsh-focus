import type { Meta, StoryObj } from '@storybook/react-vite'
import { Radio } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 展示少量互斥选择，让用户同时看到所有后果。 */
const meta = {
  id: 'kijun-radio',
  title: '数据录入/Radio 单选框',
  component: Radio,
  tags: ['autodocs'],
  parameters: guidance('Radio'),
  args: {
    label: '运行环境',
    options: [
      { value: 'dev', label: '开发' },
      { value: 'test', label: '预发布' },
      { value: 'prod', label: '生产', disabled: true },
    ],
    defaultValue: 'dev',
  },
} satisfies Meta<typeof Radio>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const first = canvas.getByRole('radio', { name: '开发' })
    first.focus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(canvas.getByRole('radio', { name: '预发布' })).toBeChecked()
    await userEvent.keyboard('{ArrowLeft}')
  },
}
export const Alternative: Story = {
  name: '纵向排列',
  args: {
    vertical: true,
    defaultValue: 'test',
    options: [
      { value: 'dev', label: '开发', description: '使用本地测试数据。' },
      { value: 'test', label: '预发布', description: '在隔离的测试项目执行。' },
      { value: 'prod', label: '生产', description: '当前角色无生产权限。', disabled: true },
    ],
  },
  play: async ({ canvas, userEvent }) => {
    const live = canvas.getByRole('radio', { name: '生产' })
    await expect(live).toHaveAccessibleDescription('当前角色无生产权限。')
    await expect(live).toBeDisabled()
    const option = live.closest('label')!
    await expect(getComputedStyle(option).flexBasis).toBe('auto')
    await expect(option.getBoundingClientRect().height).toBeLessThan(120)
    await userEvent.click(canvas.getByText('使用本地测试数据。'))
    await expect(canvas.getByRole('radio', { name: '开发' })).toBeChecked()
  },
}
