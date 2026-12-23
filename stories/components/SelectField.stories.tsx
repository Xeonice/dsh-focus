import { expect } from 'storybook/test'
import { useState } from 'react'
import { sampleStack } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SelectField } from '../../src/system'
import { guidance } from '../guidance'

/** 从一组已知选项中选择一个值，节约纵向空间。 */
const meta = {
  id: 'focus-selectfield',
  title: '数据录入/SelectField 单选下拉框',
  component: SelectField,
  tags: ['autodocs'],
  parameters: guidance('SelectField'),
  args: {
    label: '所属项目',
    defaultValue: 'auth-service',
    hint: '新路由只对所选项目生效。',
    disabled: false,
    required: true,
    error: '',
    children: (
      <>
        <option>auth-service</option>
        <option>payments-api</option>
        <option disabled>docs-site</option>
      </>
    ),
  },
  argTypes: {
    id: { control: false },
    'aria-describedby': { control: false },
    children: { control: false },
    hint: { control: 'text' },
    value: { control: false },
    defaultValue: { control: false },
  },
  decorators: [
    (Story) => (
      <div style={sampleStack}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SelectField>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { name: '选择项目' }
export const Invalid: Story = {
  name: '尚未选择',
  render: (args) => {
    const [chosen, set] = useState('')
    return (
      <SelectField
        {...args}
        error={chosen ? undefined : args.error}
        onChange={(e) => set(e.currentTarget.value)}
      />
    )
  },
  play: async ({ canvas, userEvent }) => {
    const select = canvas.getByRole('combobox')
    await expect(select).toBeInvalid()
    await userEvent.selectOptions(select, 'auth-service')
    await expect(select).toBeValid()
    await expect(canvas.queryByRole('alert')).toBeNull()
  },
  args: {
    defaultValue: '',
    children: (
      <>
        <option disabled value="">
          请选择项目
        </option>
        <option>auth-service</option>
        <option>payments-api</option>
      </>
    ),
    error: '请先选择路由所属的项目。',
  },
}
export const Disabled: Story = { name: '权限不足', args: { disabled: true, hint: '当前身份仅能浏览。' } }
