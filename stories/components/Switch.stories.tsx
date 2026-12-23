import { sampleStack } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Switch } from '../../src/system'
import { guidance } from '../guidance'
import { useState, useLayoutEffect } from 'react'
import { expect, fn, waitFor } from 'storybook/test'

/** 立即切换一个可逆、低风险的二元偏好。 */
const meta = {
  id: 'kijun-switch',
  title: '数据录入/Switch 开关',
  component: Switch,
  tags: ['autodocs'],
  parameters: guidance('Switch'),
  argTypes: { checked: { control: false }, defaultChecked: { control: false } },
  args: { label: '启用单键快捷键', disabled: false },
} satisfies Meta<typeof Switch>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '即时生效',
  args: { checked: true, onChange: fn() },
  argTypes: { checked: { control: 'boolean' } },
  render: (args) => {
    const [active, setActive] = useState(!!args.checked)
    useLayoutEffect(() => setActive(!!args.checked), [args.checked])
    return (
      <Switch
        {...args}
        checked={active}
        onChange={(e) => {
          setActive(e.currentTarget.checked)
          args.onChange?.(e)
        }}
      />
    )
  },
  play: async ({ canvas, userEvent, args }) => {
    const item = canvas.getByRole('switch')
    if (args.disabled) {
      await expect(item).toBeDisabled()
      return
    }
    // The manager sends the controlled value back after the local change.
    // Assert on the settled input after both mouse and keyboard changes.
    const checked = () => (canvas.getByRole('switch') as HTMLInputElement).checked
    const initial = checked()
    await userEvent.click(item)
    await waitFor(() => expect(checked()).toBe(!initial))
    await expect(item).toHaveFocus()
    await userEvent.keyboard(' ')
    await waitFor(() => expect(checked()).toBe(initial))
  },
}
export const Off: Story = { name: '关闭', args: { defaultChecked: false } }
export const Locked: Story = {
  name: '受策略限制',
  args: { disabled: true, defaultChecked: true },
  render: (args) => (
    <div style={sampleStack}>
      <Switch {...args} aria-describedby="policy" />
      <span id="policy">此项由组织策略控制。</span>
    </div>
  ),
}
