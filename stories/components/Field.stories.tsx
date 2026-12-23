import { sampleStack } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Field } from '../../src/system'
import { guidance } from '../guidance'
import { useState } from 'react'
import { expect } from 'storybook/test'
import { validRouteName } from '../../src/workbench/product/domain'

/** 输入单行名称、目标值、分支或预算，保留可见标签。 */
const meta = {
  id: 'kijun-field',
  title: '数据录入/Field 文本输入',
  component: Field,
  tags: ['autodocs'],
  parameters: guidance('Field'),
  args: {
    label: '路由名称',
    placeholder: '例如 auth-eval',
    hint: '以小写字母开头，可用数字和短横线。',
    required: true,
    error: '',
    disabled: false,
    readOnly: false,
  },
  decorators: [
    (Story) => (
      <div style={sampleStack}>
        <Story />
      </div>
    ),
  ],
  argTypes: {
    defaultValue: { control: false },
    id: { control: false },
    'aria-describedby': { control: false },
    hint: { control: 'text' },
    value: { control: false },
  },
} satisfies Meta<typeof Field>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { name: '必填与提示' }
export const Invalid: Story = {
  name: '错误与修改',
  parameters: { controls: { disable: true } },
  args: { defaultValue: 'Auth Eval' },
  render: (args) => {
    const [name, set] = useState(String(args.defaultValue))
    const [composing, compose] = useState(false)
    return (
      <Field
        {...args}
        defaultValue={undefined}
        value={name}
        error={composing || validRouteName(name) ? undefined : '使用 3 到 40 位小写名称，结尾不能是短横线。'}
        onCompositionStart={() => compose(true)}
        onCompositionEnd={() => compose(false)}
        onChange={(e) => set(e.target.value)}
      />
    )
  },
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole('textbox', { name: /路由名称/ })
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field).toHaveAccessibleDescription(/结尾不能是短横线/)
    await userEvent.clear(field)
    await userEvent.type(field, 'auth-eval')
    await expect(field).not.toHaveAttribute('aria-invalid')
    await userEvent.clear(field)
    await userEvent.type(field, 'Auth Eval')
  },
}
export const ReadOnly: Story = {
  name: '只读',
  args: {
    label: '所属项目',
    defaultValue: 'auth-service',
    required: false,
    readOnly: true,
    hint: '创建后不能更改所属项目。',
  },
}
export const Disabled: Story = {
  name: '已禁用',
  args: { defaultValue: 'auth-eval', disabled: true, hint: '当前身份只能查看路由。' },
}
