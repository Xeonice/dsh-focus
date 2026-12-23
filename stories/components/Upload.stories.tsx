import type { Meta, StoryObj } from '@storybook/react-vite'
import { Upload } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 选择、拖入和移除本地附件，交给业务端执行上传。 */
const meta = {
  id: 'focus-upload',
  title: '数据录入/Upload 上传',
  component: Upload,
  tags: ['autodocs'],
  parameters: guidance('Upload'),
  args: { label: '选择评测集', multiple: true, accept: '.csv,.json', maxBytes: 1048576 },
} satisfies Meta<typeof Upload>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const file = new File(['a,b'], 'benchmark.csv', { type: 'text/csv' })
    await userEvent.upload(canvas.getByLabelText('选择评测集'), file)
    await expect(canvas.getByText(/benchmark.csv/)).toBeVisible()
    const trigger = canvas.getByRole('button', { name: '选择评测集' })
    const incoming = new DataTransfer()
    incoming.items.add(new File(['x'], 'batch.csv'))
    incoming.items.add(new File(['x'], 'notes.txt'))
    trigger.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: incoming }))
    await expect(await canvas.findByRole('alert')).toHaveTextContent('本批文件均未添加')
    await expect(canvas.queryByText(/batch.csv/)).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: '移除 benchmark.csv' }))
    await expect(canvas.queryByText(/benchmark.csv/)).toBeNull()
    await expect(trigger).toHaveFocus()
  },
}
export const Alternative: Story = { name: '上传权限不足', args: { disabled: true } }
