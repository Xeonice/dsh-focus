import type { Meta, StoryObj } from '@storybook/react-vite'
import { Image } from '../../src/system'
import { guidance } from '../guidance'
import { expect, waitFor } from 'storybook/test'

/** 展示截图或图表，并按需打开清晰预览。 */
const meta = {
  id: 'focus-image',
  title: '数据展示/Image 图片',
  component: Image,
  tags: ['autodocs'],
  parameters: guidance('Image'),
  args: {
    src: 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22512%22%20height%3D%22224%22%20viewBox%3D%220%200%20512%20224%22%3E%3Cdefs%3E%3Cpattern%20id%3D%22grid%22%20width%3D%2224%22%20height%3D%2224%22%20patternUnits%3D%22userSpaceOnUse%22%3E%3Ccircle%20cx%3D%2212%22%20cy%3D%2212%22%20r%3D%221.2%22%20fill%3D%22silver%22%2F%3E%3C%2Fpattern%3E%3C%2Fdefs%3E%3Crect%20width%3D%22512%22%20height%3D%22224%22%20fill%3D%22whitesmoke%22%2F%3E%3Crect%20width%3D%22512%22%20height%3D%22224%22%20fill%3D%22url(%23grid)%22%2F%3E%3Cg%20fill%3D%22none%22%20stroke%3D%22dimgray%22%20stroke-width%3D%221.5%22%3E%3Cpath%20d%3D%22M108%20111H198C252%20111%20214%2053%20260%2053H404M198%20111C252%20111%20214%20169%20260%20169H404%22%2F%3E%3C%2Fg%3E%3Cg%20fill%3D%22black%22%3E%3Ccircle%20cx%3D%22108%22%20cy%3D%22111%22%20r%3D%2214%22%2F%3E%3Ccircle%20cx%3D%22404%22%20cy%3D%2253%22%20r%3D%2210%22%2F%3E%3Ccircle%20cx%3D%22404%22%20cy%3D%22169%22%20r%3D%2210%22%2F%3E%3C%2Fg%3E%3Cg%20stroke%3D%22black%22%20stroke-width%3D%222%22%20fill%3D%22white%22%3E%3Crect%20x%3D%22281%22%20y%3D%2233%22%20width%3D%2274%22%20height%3D%2240%22%20rx%3D%229%22%2F%3E%3Crect%20x%3D%22281%22%20y%3D%22149%22%20width%3D%2274%22%20height%3D%2240%22%20rx%3D%229%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E',
    alt: '网关分别连接主路由和备用路由',
    caption: '模型路由 · 双通道',
    width: 320,
  },
} satisfies Meta<typeof Image>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button')
    await userEvent.click(trigger)
    await waitFor(() => expect(canvas.getByRole('dialog')).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveFocus()
  },
}
export const Alternative: Story = { name: '图片不可用', args: { src: '' } }
