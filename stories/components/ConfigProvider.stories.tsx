import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { ConfigProvider, Form, Field, Message } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 给应用或局部预览指定主题、语言标记、方向和表单禁用范围。 */
const meta = {
  id: 'kijun-configprovider',
  title: '其他/ConfigProvider 全局化配置',
  component: ConfigProvider,
  tags: ['autodocs'],
  parameters: guidance('ConfigProvider'),
  args: {
    locale: 'zh-CN',
    disabled: false,
    children: <Field label="项目" name="project" defaultValue="payments-api" required pattern={'.*\\S.*'} />,
  },
  render: (args) => {
    const [saved, report] = useState('')
    return (
      <ConfigProvider {...args}>
        <div onInput={() => report('')}>
          <Form
            label="项目配置"
            submitLabel="保存项目"
            onSubmit={(data) => report(String(data.get('project')).trim())}
          >
            {args.children}
            {args.disabled && <span>项目已冻结，暂不可编辑。</span>}
          </Form>
        </div>
        {saved && <Message tone="success">已保存项目 {saved}</Message>}
      </ConfigProvider>
    )
  },
} satisfies Meta<typeof ConfigProvider>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole('textbox')
    await expect(field).toBeEnabled()
    await userEvent.clear(field)
    await userEvent.type(field, 'auth-service{Enter}')
    await expect(canvas.getByRole('status')).toHaveTextContent('已保存项目 auth-service')
    await userEvent.clear(field)
    await expect(canvas.queryByRole('status')).toBeNull()
  },
}
export const Alternative: Story = { name: '冻结表单', args: { disabled: true, label: '已冻结的项目' } }
